-- Драки на кулаках: удар, урон, отброс, нокауты.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Crews = require(script.Parent:WaitForChild("Crews"))
local PlayerData = require(script.Parent:WaitForChild("PlayerData"))

local knockbackRemote = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("Knockback") :: RemoteEvent

local Combat = {}

local lastPunch: { [Player]: number } = {}
-- Кто последним бил этого человека: нужно, чтобы засчитать нокаут.
local lastHit: { [Humanoid]: { attacker: Player, time: number } } = setmetatable({}, { __mode = "k" }) :: any

local function getRoot(character: Model?): BasePart?
	if not character then
		return nil
	end
	local root = character:FindFirstChild("HumanoidRootPart")
	if root and root:IsA("BasePart") then
		return root
	end
	return nil
end

local function getHumanoid(character: Model?): Humanoid?
	if not character then
		return nil
	end
	return character:FindFirstChildOfClass("Humanoid")
end

-- Ближайший противник перед игроком в пределах дальности удара.
local function findTarget(attacker: Player): (Player?, Humanoid?)
	local root = getRoot(attacker.Character)
	if not root then
		return nil, nil
	end
	local look = root.CFrame.LookVector
	local bestPlayer, bestHumanoid, bestDistance = nil, nil, Config.Combat.Range

	for _, other in Players:GetPlayers() do
		if Crews.AreEnemies(attacker, other) then
			local otherRoot = getRoot(other.Character)
			local otherHumanoid = getHumanoid(other.Character)
			if otherRoot and otherHumanoid and otherHumanoid.Health > 0 then
				local offset = otherRoot.Position - root.Position
				local distance = offset.Magnitude
				if distance > 0.01 and distance <= bestDistance and look:Dot(offset.Unit) > 0.2 then
					bestPlayer, bestHumanoid, bestDistance = other, otherHumanoid, distance
				end
			end
		end
	end
	return bestPlayer, bestHumanoid
end

local function punch(player: Player, tool: Tool)
	local now = os.clock()
	if now - (lastPunch[player] or 0) < Config.Combat.Cooldown then
		return
	end
	lastPunch[player] = now

	local humanoid = getHumanoid(player.Character)
	if not humanoid or humanoid.Health <= 0 or tool.Parent ~= player.Character then
		return
	end

	-- Анимация замаха из стандартного скрипта Animate.
	local anim = Instance.new("StringValue")
	anim.Name = "toolanim"
	anim.Value = "Slash"
	anim.Parent = tool

	local handle = tool:FindFirstChild("Handle")
	local swing = handle and handle:FindFirstChild("Swing")
	if swing and swing:IsA("Sound") then
		swing:Play()
	end

	if Crews.IsInOwnSafeZone(player) then
		return -- из своего штаба не бьют
	end

	local target, targetHumanoid = findTarget(player)
	if not target or not targetHumanoid then
		return
	end
	if Crews.IsInOwnSafeZone(target) then
		PlayerData.Notify(player, "Это чужой штаб — тут не трогают", "info")
		return
	end

	targetHumanoid:TakeDamage(Config.Combat.Damage)
	lastHit[targetHumanoid] = { attacker = player, time = now }

	local root = getRoot(player.Character)
	local targetRoot = getRoot(target.Character)
	if root and targetRoot then
		local direction = (targetRoot.Position - root.Position) * Vector3.new(1, 0, 1)
		if direction.Magnitude > 0.01 then
			knockbackRemote:FireClient(target, direction.Unit * Config.Combat.Knockback)
		end
	end
end

local function makeFists(player: Player): Tool
	local tool = Instance.new("Tool")
	tool.Name = "Кулаки"
	tool.ToolTip = "Драться: клик или тап"
	tool.CanBeDropped = false
	tool.RequiresHandle = true

	-- Невидимая «рукоятка»: без неё стандартные анимации инструмента не играют.
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.4, 0.4, 0.4)
	handle.Transparency = 1
	handle.CanCollide = false
	handle.CanTouch = false
	handle.CanQuery = false
	handle.Massless = true
	handle.Parent = tool

	local swing = Instance.new("Sound")
	swing.Name = "Swing"
	swing.SoundId = "rbxasset://sounds/swordslash.wav"
	swing.Volume = 0.45
	swing.Parent = handle

	tool.Activated:Connect(function()
		punch(player, tool)
	end)
	return tool
end

local function onCharacterAdded(player: Player, character: Model)
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	humanoid.BreakJointsOnDeath = false -- без разлетающихся частей тела

	humanoid.Died:Connect(function()
		local hit = lastHit[humanoid]
		lastHit[humanoid] = nil
		if hit and os.clock() - hit.time <= Config.Combat.AssistWindow and hit.attacker.Parent then
			PlayerData.AddRespect(hit.attacker, Config.Combat.RespectForKnockout, "нокаут")
			PlayerData.NotifyAll(string.format("%s вырубает %s", hit.attacker.DisplayName, player.DisplayName), "ko")
		end
	end)

	local backpack = player:WaitForChild("Backpack")
	local fists = makeFists(player)
	fists.Parent = backpack
	task.defer(function()
		if humanoid.Parent and humanoid.Health > 0 and fists.Parent == backpack then
			humanoid:EquipTool(fists)
		end
	end)
end

function Combat.Init()
	local function onPlayer(player: Player)
		player.CharacterAdded:Connect(function(character)
			onCharacterAdded(player, character)
		end)
		if player.Character then
			task.spawn(onCharacterAdded, player, player.Character)
		end
	end

	Players.PlayerAdded:Connect(onPlayer)
	for _, player in Players:GetPlayers() do
		onPlayer(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastPunch[player] = nil
	end)
end

return Combat
