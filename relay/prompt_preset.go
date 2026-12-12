package relay

import (
	"bytes"
	"encoding/json"
	"errors"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	relayconstant "github.com/QuantumNous/new-api/relay/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
	"github.com/tidwall/sjson"
)

// Apply once, after validation and before accounting, conversion and channel retries.
func ApplyPromptPreset(info *relaycommon.RelayInfo) error {
	preset := model.PresetForModel(info.UserSetting.PromptPresetID, info.OriginModelName)
	if preset == nil {
		return nil
	}
	switch req := info.Request.(type) {
	case *dto.GeneralOpenAIRequest:
		if info.RelayMode == relayconstant.RelayModeCompletions {
			switch prompt := req.Prompt.(type) {
			case string:
				req.Prompt = preset.CompletionPrefix + prompt
			case []any:
				for i, v := range prompt {
					if text, ok := v.(string); ok {
						prompt[i] = preset.CompletionPrefix + text
					}
				}
			default:
				return nil
			}
			break
		}
		if len(req.Messages) == 0 {
			return nil
		}
		n := 0
		for n < len(req.Messages) && (req.Messages[n].Role == "system" || req.Messages[n].Role == "developer") {
			n++
		}
		var system *dto.Message
		if preset.System != "" {
			if n > 0 {
				req.Messages[0].Content = prependSystem(preset.System, req.Messages[0].Content)
			} else {
				system = &dto.Message{Role: req.GetSystemRoleName(), Content: preset.System}
			}
		}
		if system == nil && len(preset.Messages) == 0 {
			break
		}
		messages := make([]dto.Message, 0, len(req.Messages)+len(preset.Messages)+1)
		if system != nil {
			messages = append(messages, *system)
		}
		messages = append(messages, req.Messages[:n]...)
		for _, m := range preset.Messages {
			messages = append(messages, dto.Message{Role: m.Role, Content: m.Content})
		}
		req.Messages = append(messages, req.Messages[n:]...)
	case *dto.ClaudeRequest:
		if preset.System != "" {
			req.System = prependSystem(preset.System, req.System)
		}
		if len(preset.Messages) > 0 {
			messages := make([]dto.ClaudeMessage, 0, len(req.Messages)+len(preset.Messages))
			for _, m := range preset.Messages {
				messages = append(messages, dto.ClaudeMessage{Role: m.Role, Content: m.Content})
			}
			req.Messages = append(messages, req.Messages...)
		}
	case *dto.GeminiChatRequest:
		prependGemini(req, preset)
	case *dto.OpenAIResponsesRequest:
		if err := prependResponses(&req.Instructions, &req.Input, preset); err != nil {
			return err
		}
	case *dto.OpenAIResponsesCompactionRequest:
		if err := prependResponses(&req.Instructions, &req.Input, preset); err != nil {
			return err
		}
	default:
		return nil
	}
	info.PresetBodyPending = true
	info.PresetSystemPrefix = preset.System
	return nil
}

func prependSystem(prefix string, existing any) any {
	switch content := existing.(type) {
	case string:
		if content != "" {
			return prefix + "\n" + content
		}
	case []any:
		return append([]any{map[string]any{"type": "text", "text": prefix}}, content...)
	}
	return prefix
}

func prependGemini(req *dto.GeminiChatRequest, p *model.PromptPreset) {
	if len(req.Requests) > 0 {
		for i := range req.Requests {
			prependGemini(&req.Requests[i], p)
		}
		return
	}
	if p.System != "" {
		if req.SystemInstructions == nil {
			req.SystemInstructions = &dto.GeminiChatContent{}
		}
		req.SystemInstructions.Parts = append([]dto.GeminiPart{{Text: p.System}}, req.SystemInstructions.Parts...)
	}
	if len(p.Messages) == 0 {
		return
	}
	contents := make([]dto.GeminiChatContent, 0, len(req.Contents)+len(p.Messages))
	for _, m := range p.Messages {
		role := m.Role
		if role == "assistant" {
			role = "model"
		}
		contents = append(contents, dto.GeminiChatContent{Role: role, Parts: []dto.GeminiPart{{Text: m.Content}}})
	}
	req.Contents = append(contents, req.Contents...)
}

func prependResponses(instructions, input *json.RawMessage, p *model.PromptPreset) error {
	if p.System != "" {
		var previous string
		if len(*instructions) > 0 && common.Unmarshal(*instructions, &previous) != nil {
			return errors.New("instructions 必须是字符串")
		}
		data, err := common.Marshal(prependSystem(p.System, previous))
		if err != nil {
			return err
		}
		*instructions = data
	}
	if len(p.Messages) == 0 {
		return nil
	}
	raw := bytes.TrimSpace(*input)
	prefix := p.MessagesJSON
	if len(raw) == 0 || bytes.Equal(raw, []byte("null")) {
		*input = bytes.Clone(prefix)
		return nil
	}
	if raw[0] == '"' {
		data := make([]byte, 0, len(raw)+len(prefix)+32)
		data = append(data, prefix[:len(prefix)-1]...)
		data = append(data, `,{"role":"user","content":`...)
		*input = append(append(data, raw...), '}', ']')
		return nil
	}
	if raw[0] != '[' {
		return errors.New("input 必须是字符串或消息列表")
	}
	// Leave original items (tool calls, images and provider metadata) untouched.
	pos := 1
	if role := gjson.GetBytes(raw, "0.role").String(); role == "system" || role == "developer" {
		gjson.ParseBytes(raw).ForEach(func(_, item gjson.Result) bool {
			role := item.Get("role").String()
			if role != "system" && role != "developer" {
				return false
			}
			pos = item.Index + len(item.Raw)
			return true
		})
	}
	out := make([]byte, 0, len(raw)+len(prefix))
	out = append(out, raw[:pos]...)
	if pos > 1 {
		out = append(out, ',')
	}
	out = append(out, prefix[1:len(prefix)-1]...)
	if pos == 1 && len(bytes.TrimSpace(raw[1:len(raw)-1])) > 0 {
		out = append(out, ',')
	}
	*input = append(out, raw[pos:]...)
	return nil
}

// Passthrough channels read the original body. Patch only the conversation fields,
// leaving provider-specific top-level parameters intact.
func promptBodyStorage(c *gin.Context, info *relaycommon.RelayInfo) (common.BodyStorage, error) {
	storage, err := common.GetBodyStorage(c)
	if err != nil || !info.PresetBodyPending {
		return storage, err
	}
	data, err := storage.Bytes()
	if err != nil {
		return nil, err
	}
	set := func(key string, value any) {
		if err == nil {
			data, err = sjson.SetBytes(data, key, value)
		}
	}
	switch req := info.Request.(type) {
	case *dto.GeneralOpenAIRequest:
		if info.RelayMode == relayconstant.RelayModeCompletions {
			set("prompt", req.Prompt)
		} else {
			set("messages", req.Messages)
		}
	case *dto.ClaudeRequest:
		if req.System != nil {
			set("system", req.System)
		}
		set("messages", req.Messages)
	case *dto.GeminiChatRequest:
		if len(req.Requests) > 0 {
			set("requests", req.Requests)
			break
		}
		if req.SystemInstructions != nil {
			key := "systemInstruction"
			if gjson.GetBytes(data, "system_instruction").Exists() {
				key = "system_instruction"
			}
			set(key, req.SystemInstructions)
		}
		set("contents", req.Contents)
	case *dto.OpenAIResponsesRequest:
		if len(req.Instructions) > 0 {
			set("instructions", req.Instructions)
		}
		set("input", req.Input)
	case *dto.OpenAIResponsesCompactionRequest:
		if len(req.Instructions) > 0 {
			set("instructions", req.Instructions)
		}
		set("input", req.Input)
	}
	if err != nil {
		return nil, err
	}
	next, err := common.CreateBodyStorage(data)
	if err != nil {
		return nil, err
	}
	c.Set(common.KeyBodyStorage, next)
	c.Request.ContentLength = int64(len(data))
	_ = storage.Close()
	info.PresetBodyPending = false
	return next, nil
}
