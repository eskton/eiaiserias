-- Уважение, ранги, таблица лидеров и сохранение между заходами.

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))

local notifyRemote = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("Notify") :: RemoteEvent

local PlayerData = {}

local RESPECT = "Уважение"
local RANK = "Ранг"

local store: DataStore? = nil
local storeWorks = true
local loaded: { [Player]: boolean } = {}

local function disableSaving(reason: any)
	if storeWorks then
		storeWorks = false
		warn("[Улица 87] Сохранения выключены (в Studio это нормально): " .. tostring(reason))
	end
end

local function getStore(): DataStore?
	if not storeWorks then
		return nil
	end
	if store then
		return store
	end
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(Config.Data.StoreName)
	end)
	if ok then
		store = result
		return result
	end
	disableSaving(result)
	return nil
end

local function key(player: Player): string
	return "p_" .. player.UserId
end

-- Возвращает (уважение, удалось ли загрузить).
local function load(player: Player): (number, boolean)
	local ds = getStore()
	if not ds then
		return 0, false
	end
	for _ = 1, 3 do
		local ok, value = pcall(function()
			return ds:GetAsync(key(player))
		end)
		if ok then
			if type(value) == "table" and type(value.Respect) == "number" then
				return value.Respect, true
			end
			return 0, true
		end
		local message = tostring(value)
		if string.find(message, "StudioAccessToApisNotAllowed") or string.find(message, "publish") then
			disableSaving(message)
			return 0, false
		end
		warn("[Улица 87] Не удалось загрузить данные " .. player.Name .. ": " .. message)
		task.wait(2)
	end
	return 0, false
end

local function save(player: Player)
	-- Не сохраняем, если загрузка не удалась: иначе затрём старый прогресс нулём.
	if not loaded[player] then
		return
	end
	local ds = getStore()
	if not ds then
		return
	end
	local respect = PlayerData.GetRespect(player)
	local ok, err = pcall(function()
		ds:SetAsync(key(player), { Respect = respect })
	end)
	if not ok then
		warn("[Улица 87] Не удалось сохранить " .. player.Name .. ": " .. tostring(err))
	end
end

local function setup(player: Player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"

	local respect = Instance.new("IntValue")
	respect.Name = RESPECT
	respect.Parent = stats

	local rank = Instance.new("StringValue")
	rank.Name = RANK
	rank.Value = Config.Ranks[1].Name
	rank.Parent = stats

	stats.Parent = player

	local value, ok = load(player)
	if player.Parent == nil then
		return -- игрок успел выйти
	end
	loaded[player] = ok
	respect.Value = value
	local _, current = Config.GetRank(value)
	rank.Value = current.Name
end

function PlayerData.Notify(player: Player, text: string, kind: string?)
	notifyRemote:FireClient(player, text, kind or "info")
end

function PlayerData.NotifyAll(text: string, kind: string?)
	notifyRemote:FireAllClients(text, kind or "info")
end

function PlayerData.GetRespect(player: Player): number
	local stats = player:FindFirstChild("leaderstats")
	local respect = stats and stats:FindFirstChild(RESPECT)
	if respect and respect:IsA("IntValue") then
		return respect.Value
	end
	return 0
end

-- Добавить уважение. reason — короткая подпись для всплывающего сообщения.
function PlayerData.AddRespect(player: Player, amount: number, reason: string?)
	local stats = player:FindFirstChild("leaderstats")
	local respect = stats and stats:FindFirstChild(RESPECT)
	local rank = stats and stats:FindFirstChild(RANK)
	if not (respect and respect:IsA("IntValue") and rank and rank:IsA("StringValue")) then
		return
	end

	local oldIndex = Config.GetRank(respect.Value)
	respect.Value = math.max(0, respect.Value + amount)
	local newIndex, newRank = Config.GetRank(respect.Value)
	rank.Value = newRank.Name

	if reason then
		PlayerData.Notify(player, string.format("+%d уважения: %s", amount, reason), "respect")
	end
	if newIndex > oldIndex then
		PlayerData.NotifyAll(string.format("%s теперь %s!", player.DisplayName, newRank.Name), "rank")
	end
end

function PlayerData.Init()
	Players.PlayerAdded:Connect(setup)
	for _, player in Players:GetPlayers() do
		task.spawn(setup, player)
	end

	Players.PlayerRemoving:Connect(function(player)
		save(player)
		loaded[player] = nil
	end)

	game:BindToClose(function()
		if not storeWorks then
			return
		end
		for _, player in Players:GetPlayers() do
			task.spawn(save, player)
		end
		task.wait(3)
	end)

	task.spawn(function()
		while true do
			task.wait(Config.Data.AutosaveInterval)
			for _, player in Players:GetPlayers() do
				task.spawn(save, player)
			end
		end
	end)
end

return PlayerData
