local screen
Events.SubscribeRemote("PandoraDenied__ID__",function(denied)
    if denied == true and not screen then
        screen = WebUI("Pandora Kimetsu __ID__", "file://UI/denied.html", WidgetVisibility.Visible)
    elseif denied == false and screen then
        screen:Destroy()
        screen = nil
    end
end)