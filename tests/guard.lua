local mode, file = arg[1],arg[2]
local clock=1700000000
os.time=function()return clock end
local timers,started,stopped={},0,0
local code=403
local function output(s)
    if s:find("disponible") then started=started+1 end
    if s:find("arrêtée") then stopped=stopped+1 end
end
print=output
Console={Log=output}
timer={Create=function(name,seconds,count,fn) timers[seconds]=fn end}
Timer={SetInterval=function(fn,ms) timers[ms/1000]=fn end}
HTTPMethod={POST=1}
local function reply(cb) cb(code,tostring(clock+45)) end
if mode=="gmod" then
 HTTP=function(t) reply(t.success) return true end
else
 HTTP={RequestAsync=function(uri,path,method,data,mime,zip,headers,cb) reply(cb) end}
end
local denied,visible,callback,render
AddCSLuaFile=function() end
resource={AddFile=function() end}
SetGlobalBool=function(_,value) denied=value end
GetGlobalBool=function() return denied end
Reliability={Reliable=1}
Events={BroadcastRemote=function(_,_,value) denied=value;callback(value) end,SubscribeRemote=function(_,fn) callback=fn end}
WidgetVisibility={Visible=1}
WebUI=function() visible=true;return {Destroy=function() visible=false end} end
hook={Add=function() end}
ScrW=function()return 1920 end
ScrH=function()return 1080 end
IsValid=function(obj)return obj and visible end
vgui={Create=function()
 visible=true
 return setmetatable({Remove=function() visible=false end,SetHTML=function(_,html)assert(html:find('Kimetsu'))end},{__index=function() return function()end end})
end}
local function check(expected)
 if mode=='gmod' then timers[0.5]() end
 assert(denied==expected and visible==expected)
end
dofile(arg[3])
dofile(file)
check(true)
assert(started==0)
code=200
timers[5]()
check(false)
assert(started==1)
timers[5]()
assert(started==1)
code=403
timers[5]()
check(true)
assert(stopped==1)
code=200
timers[5]()
clock=clock+70
timers[1]()
check(true)
assert(started==2 and stopped==2)
io.write("OK Lua "..mode.." refus, démarrage, arrêt, expiration\n")
