local brand = "Sécurisé par Pandora Shield · __NAME__"
local token = "__TOKEN__"
local endpoint = "127.0.0.1:__PORT__"
local expiry, sequence, active = 0, 0, false
local function allowed()
    return os.time() < expiry
end
__ADAPTER__
local function broadcast()
    publish(not (active and allowed()))
end
local function initialize()
__FEATURE__
end
local shutdown
local function update(value)
    expiry = value
    if allowed() and not active then
        local ok, cleanup = pcall(initialize)
        if not ok or type(cleanup) ~= "function" then
            expiry = 0
            broadcast()
            log(brand .. " · Initialisation refusée")
            return
        end
        shutdown = cleanup
        active = true
        log(brand .. " · Autorisé")
    elseif not allowed() and active then
        active = false
        pcall(shutdown)
        log(brand .. " · Accès refusé")
    end
    broadcast()
end
local function poll()
    if not allowed() then update(0) end
    sequence = sequence + 1
    local id = sequence
    local function done(code, body)
        if sequence ~= id then return end
        sequence = sequence + 1
        local untilTime = tonumber(body) or 0
        if code ~= 200 or untilTime <= os.time() or untilTime > os.time()+61 then untilTime = 0 end
        update(untilTime)
    end
    if not pcall(request, done) then done(0, "") end
end
log(brand .. " · Verrouillé en attente de validation")
every(function() if active and not allowed() then update(0) end end, 1, "expire")
every(broadcast, 2, "screen")
every(poll, 5, "check")
poll()
