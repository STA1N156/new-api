package controller

import (
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
)

// Public responses contain only the selection metadata. Admin fields are opt-in.
type presetListItem struct {
	ID             string                `json:"id"`
	Name           string                `json:"name"`
	Models         []string              `json:"models"`
	Published      bool                  `json:"published"`
	CharacterCount int                   `json:"character_count"`
	System         string                `json:"system,omitempty"`
	Messages       []model.PresetMessage `json:"messages,omitempty"`
}

func GetPromptPresets(c *gin.Context) {
	setting, _ := common.GetContextKeyType[dto.UserSetting](c, constant.ContextKeyUserSetting)
	admin := c.GetInt("role") >= common.RoleAdminUser
	active := ""
	presets := model.PromptPresets()
	items := make([]presetListItem, 0, len(presets))
	for _, p := range presets {
		if p.ID == setting.PromptPresetID {
			active = p.ID
		} else if !admin && !p.Published {
			continue
		}
		item := presetListItem{ID: p.ID, Name: p.Name, Models: p.Models, Published: p.Published, CharacterCount: p.CharacterCount}
		if admin {
			item.System = p.System
			item.Messages = p.Messages
		}
		items = append(items, item)
	}
	common.ApiSuccess(c, gin.H{"items": items, "active": active})
}

func SelectPromptPreset(c *gin.Context) {
	var input struct {
		ID *string `json:"id"`
	}
	if c.ShouldBindJSON(&input) != nil || input.ID == nil {
		common.ApiErrorMsg(c, "请选择预设")
		return
	}
	if *input.ID != "" && model.PublishedPreset(*input.ID) == nil {
		common.ApiErrorMsg(c, "该预设未发布或已下架")
		return
	}
	user, err := model.GetUserById(c.GetInt("id"), false)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	settings := user.GetSetting()
	settings.PromptPresetID = *input.ID
	if err := model.UpdateUserSetting(user.Id, settings); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, *input.ID)
}

func SavePromptPreset(c *gin.Context) {
	var preset model.PromptPreset
	remove := c.Request.Method == "DELETE"
	if remove {
		preset.ID = c.Param("id")
	} else if err := c.ShouldBindJSON(&preset); err != nil {
		common.ApiErrorMsg(c, "预设格式无效")
		return
	}
	if err := model.SavePromptPreset(preset, remove); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func ReorderPromptPresets(c *gin.Context) {
	var input struct {
		IDs []string `json:"ids"`
	}
	if c.ShouldBindJSON(&input) != nil || input.IDs == nil {
		common.ApiErrorMsg(c, "预设顺序无效")
		return
	}
	if err := model.ReorderPromptPresets(input.IDs); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}
