package model

import (
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const promptPresetsKey = "PersonalizationPresets"

type PresetMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type PromptPreset struct {
	ID               string          `json:"id"`
	Name             string          `json:"name"`
	System           string          `json:"system"`
	Messages         []PresetMessage `json:"messages"`
	Published        bool            `json:"published"`
	Models           []string        `json:"models"`
	CharacterCount   int             `json:"-"`
	modelSet         map[string]struct{}
	MessagesJSON     []byte `json:"-"`
	CompletionPrefix string `json:"-"`
}

// All slices belong to one immutable revision. Readers never take the settings lock.
type presetCatalog struct {
	items []PromptPreset
	byID  map[string]*PromptPreset
}

var presets atomic.Pointer[presetCatalog]
var presetWrite sync.Mutex

func presetByID(id string) *PromptPreset {
	if id == "" {
		return nil
	}
	if catalog := presets.Load(); catalog != nil {
		return catalog.byID[id]
	}
	return nil
}

// Unpublishing prevents new selections. Existing selections follow the ID until deletion.
func PublishedPreset(id string) *PromptPreset {
	item := presetByID(id)
	if item == nil || !item.Published {
		return nil
	}
	return item
}

// Match the public model ID, before the selected channel remaps it.
func PresetForModel(id, modelName string) *PromptPreset {
	preset := presetByID(id)
	if preset == nil {
		return nil
	}
	if _, ok := preset.modelSet[modelName]; !ok {
		return nil
	}
	return preset
}

func PromptPresets() []PromptPreset {
	if catalog := presets.Load(); catalog != nil {
		return catalog.items
	}
	return []PromptPreset{}
}

func parsePromptPresets(value string) (*presetCatalog, error) {
	var items []PromptPreset
	if err := common.Unmarshal([]byte(value), &items); err != nil {
		return nil, err
	}
	catalog := &presetCatalog{items: items, byID: make(map[string]*PromptPreset)}
	names := make(map[string]bool)
	for i := range items {
		item := &items[i]
		item.Name = strings.TrimSpace(item.Name)
		if item.ID == "" || catalog.byID[item.ID] != nil || item.Name == "" || utf8.RuneCountInString(item.Name) > 64 || names[item.Name] {
			return nil, errors.New("预设名称不能为空、重复或超过 64 个字")
		}
		names[item.Name] = true
		item.CharacterCount = utf8.RuneCountInString(item.System)
		if strings.TrimSpace(item.System) == "" && len(item.Messages) == 0 {
			return nil, errors.New("请填写系统提示词或添加前置对话")
		}
		for _, m := range item.Messages {
			item.CharacterCount += utf8.RuneCountInString(m.Content)
			if (m.Role != "user" && m.Role != "assistant") || strings.TrimSpace(m.Content) == "" {
				return nil, errors.New("前置对话仅支持非空的用户或 AI 消息")
			}
		}
		if len(item.Models) == 0 {
			return nil, errors.New("请至少选择一个适用模型")
		}
		item.modelSet = make(map[string]struct{}, len(item.Models))
		for _, name := range item.Models {
			if strings.TrimSpace(name) == "" || strings.TrimSpace(name) != name {
				return nil, errors.New("模型名称无效")
			}
			if _, ok := item.modelSet[name]; ok {
				return nil, errors.New("请勿重复选择模型")
			}
			item.modelSet[name] = struct{}{}
		}
		encoded, err := common.Marshal(item.Messages)
		if err != nil {
			return nil, err
		}
		item.MessagesJSON = encoded
		var prefix strings.Builder
		if item.System != "" {
			prefix.WriteString(item.System + "\n")
		}
		for _, m := range item.Messages {
			prefix.WriteString(m.Role + ": " + m.Content + "\n")
		}
		item.CompletionPrefix = prefix.String()
		catalog.byID[item.ID] = item
	}
	return catalog, nil
}

func SavePromptPreset(item PromptPreset, remove bool) error {
	return updatePromptPresets(func(items []PromptPreset) ([]PromptPreset, error) {
		if item.ID == "" && !remove {
			item.ID = common.GetUUID()
			item.Published = true
			return append(items, item), nil
		}
		for i, p := range items {
			if p.ID != item.ID {
				continue
			}
			if remove {
				return append(items[:i], items[i+1:]...), nil
			}
			items[i] = item
			return items, nil
		}
		return nil, errors.New("该预设已删除，请刷新后重试")
	})
}

func ReorderPromptPresets(ids []string) error {
	return updatePromptPresets(func(items []PromptPreset) ([]PromptPreset, error) {
		mismatch := errors.New("预设列表已变更，请刷新后重新排序")
		if len(ids) != len(items) {
			return nil, mismatch
		}
		byID := make(map[string]PromptPreset, len(items))
		for _, p := range items {
			byID[p.ID] = p
		}
		for i, id := range ids {
			p, ok := byID[id]
			if !ok {
				return nil, mismatch
			}
			items[i] = p
			delete(byID, id)
		}
		return items, nil
	})
}

// Serialize rare admin writes, including edits from different replicas.
func updatePromptPresets(change func([]PromptPreset) ([]PromptPreset, error)) error {
	presetWrite.Lock()
	defer presetWrite.Unlock()
	var value string
	err := DB.Transaction(func(tx *gorm.DB) error {
		opt := Option{Key: promptPresetsKey, Value: "[]"}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&opt).Error; err != nil {
			return err
		}
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&opt).Error; err != nil {
			return err
		}
		var items []PromptPreset
		if err := common.Unmarshal([]byte(opt.Value), &items); err != nil {
			return err
		}
		items, err := change(items)
		if err != nil {
			return err
		}
		encoded, err := common.Marshal(items)
		if err != nil {
			return err
		}
		value = string(encoded)
		if _, err = parsePromptPresets(value); err != nil {
			return err
		}
		return tx.Model(&opt).Update("value", value).Error
	})
	if err != nil {
		return err
	}
	return updateOptionMap(promptPresetsKey, value)
}
