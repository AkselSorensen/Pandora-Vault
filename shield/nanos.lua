local function log(text) Console.Log(text) end
local function every(fn, seconds, name)
    Timer.SetInterval(fn, seconds * 1000)
end
local function request(done)
    HTTP.RequestAsync(endpoint, "/lease", HTTPMethod.POST, token, "text/plain", false, {}, function(status, data)
        done(status, data)
    end)
end
local function publish(denied)
    Events.BroadcastRemote("PandoraDenied__ID__", Reliability.Reliable,denied)
end