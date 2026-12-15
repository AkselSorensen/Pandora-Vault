if CLIENT then return end
local log = print
local function every(fn, seconds, name)
    timer.Create("pandora_" .. token:sub(1,12) .. name, seconds, 0, fn)
end
local function request(done)
    local queued = HTTP({url="http://"..endpoint.."/lease",method="POST",type="text/plain",body=token,
        success=function(code, body) done(code,body) end,
        failed=function() done(0,"") end})
    if not queued then done(0,"") end
end
AddCSLuaFile("autorun/client/pandora___ID__.lua")
resource.AddFile("materials/pandora_shield/mountain.png")
local function publish(denied)
    SetGlobalBool("pandora_denied___ID__",denied)
end