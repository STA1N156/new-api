package service

import (
	"bytes"
	"net/http"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
	"github.com/tidwall/gjson"
)

func ChannelHidesOriginalError(c *gin.Context) bool {
	settings, _ := common.GetContextKeyType[dto.ChannelSettings](c, constant.ContextKeyChannelSetting)
	return settings.HideOriginalError
}

func GenericChannelError(code int) gin.H {
	return gin.H{"code": code, "message": constant.GenericChannelErrorMessage}
}

// PublicChannelFrame strips upstream error details at the point of delivery.
// Relay handlers still receive the original payload for accounting and logging.
func PublicChannelFrame(c *gin.Context, data string) string {
	if ChannelHidesOriginalError(c) {
		if masked := redactedChannelError(common.StringToByteSlice(data)); masked != nil {
			return string(masked)
		}
	}
	return data
}

func redactedChannelError(data []byte) []byte {
	if !bytes.Contains(data, []byte(`"error"`)) && !bytes.Contains(data, []byte(`"response.failed"`)) {
		return nil
	}
	frame := gjson.ParseBytes(data)
	event := frame.Get("type").String()
	upstream := frame.Get("error")
	if upstream.Type == gjson.Null {
		upstream = frame.Get("response.error")
	}
	if upstream.Type == gjson.Null {
		upstream = frame.Get("response.status_details.error")
	}
	if upstream.Type == gjson.Null && event != "error" && event != "response.error" && event != "response.failed" {
		return nil
	}
	if upstream.Type == gjson.False || (upstream.Type == gjson.String && upstream.Str == "") {
		return nil
	}
	code := upstream.Get("code").Int()
	if code < 400 || code > 599 {
		code = frame.Get("code").Int()
	}
	if code < 400 || code > 599 {
		code = http.StatusBadGateway
	}
	err := GenericChannelError(int(code))
	payload := gin.H{"error": err}
	switch event {
	case "error", "response.error":
		payload["type"] = event
	case "response.failed", "response.done", "response.completed":
		response := gin.H{"status": "failed", "error": err}
		if event == "response.done" && frame.Get("response.status_details.error").Exists() {
			response = gin.H{"status": "failed", "status_details": gin.H{"type": "failed", "error": err}}
		}
		payload = gin.H{"type": event, "response": response}
	}
	masked, _ := common.Marshal(payload)
	return masked
}
