local panel
local function drawScreen()
    if not GetGlobalBool("pandora_denied___ID__",false) then
        if IsValid(panel) then panel:Remove() end
        return
    end
    if not IsValid(panel) then
        panel = vgui.Create("DHTML")
        panel:SetAllowLua(false)
        panel:SetMouseInputEnabled(false)
        panel:SetKeyboardInputEnabled(false)
        panel:SetPaintedManually(false)
        panel:SetPos(0,0)
        panel:SetZPos(32000)
        panel:SetHTML([=[__HTML__]=])
    end
    panel:SetSize(ScrW(),ScrH())
end
timer.Create("pandora_screen___ID__",0.5,0,drawScreen)
hook.Add("ShutDown","pandora_screen___ID__",function()
    if IsValid(panel) then panel:Remove() end
end)