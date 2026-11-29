-- Точка входа сервера: создаёт удалённые события, карту, районы и запускает системы.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

-- Удалённые события для связи сервера и игроков. Создаём до запуска модулей.
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
for _, name in { "Notify", "ChooseCrew", "Knockback" } do
	local remote = Instance.new("RemoteEvent")
	remote.Name = name
	remote.Parent = remotes
end
remotes.Parent = ReplicatedStorage

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local MapBuilder = require(script.Parent:WaitForChild("MapBuilder"))
local Crews = require(script.Parent:WaitForChild("Crews"))
local PlayerData = require(script.Parent:WaitForChild("PlayerData"))
local Combat = require(script.Parent:WaitForChild("Combat"))
local Territory = require(script.Parent:WaitForChild("Territory"))

-- Появлением персонажей управляем сами, чтобы сначала успела построиться карта.
Players.CharacterAutoLoads = false

MapBuilder.Build()
MapBuilder.SetupLighting()
Crews.Init()
PlayerData.Init()
Combat.Init()
Territory.Init()

local lastSwitch: { [Player]: number } = {}

local function spawnCharacter(player: Player)
	if player.Parent then
		player:LoadCharacter()
	end
end

local function onPlayerAdded(player: Player)
	Crews.SetCrew(player, Config.Loners.Id)

	player.CharacterAdded:Connect(function(character)
		local humanoid = character:WaitForChild("Humanoid") :: Humanoid
		humanoid.Died:Connect(function()
			task.delay(Config.Combat.RespawnTime, function()
				-- Не перерождаем, если игрок уже появился заново (например, сменил район).
				if player.Character == character then
					spawnCharacter(player)
				end
			end)
		end)
	end)

	spawnCharacter(player)
	PlayerData.Notify(player, "Добро пожаловать на " .. Config.GameName .. "! Выбери район.", "info")
end

Players.PlayerAdded:Connect(onPlayerAdded)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayerAdded, player)
end

Players.PlayerRemoving:Connect(function(player)
	lastSwitch[player] = nil
end)

local chooseCrew = remotes:WaitForChild("ChooseCrew") :: RemoteEvent
chooseCrew.OnServerEvent:Connect(function(player: Player, crewId: any)
	if type(crewId) ~= "string" then
		return
	end
	local crew = Config.GetCrew(crewId)
	if not crew or Crews.GetCrewId(player) == crewId then
		return
	end

	local now = os.clock()
	local remaining = Config.CrewSwitchCooldown - (now - (lastSwitch[player] or -math.huge))
	if remaining > 0 then
		PlayerData.Notify(player, string.format("Сменить район можно через %d сек.", math.ceil(remaining)), "info")
		return
	end
	lastSwitch[player] = now

	Crews.SetCrew(player, crewId)
	if crewId == Config.Loners.Id then
		PlayerData.NotifyAll(player.DisplayName .. " теперь одиночка", "crew")
	else
		PlayerData.NotifyAll(player.DisplayName .. " теперь за " .. crew.Name, "crew")
	end
	spawnCharacter(player)
end)
