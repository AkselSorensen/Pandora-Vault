-- Votre code serveur démarre ici, uniquement après validation.
-- Vérifier allowed() dans chaque action, y compris les callbacks différés.
local function action()
    if not allowed() then return false end
    log("Pandora · Fonction protégée disponible")
    return true
end
action()
return function()
    -- Décrocher ici les événements et les timers de votre addon.
    log("Pandora · Fonction protégée arrêtée")
end