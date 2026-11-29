-- Интерфейс игрока: район, ранг, уважение, выбор района, территории, сообщения, нокаут.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local remotes = ReplicatedStorage:WaitForChild("Remotes")
local notifyRemote = remotes:WaitForChild("Notify") :: RemoteEvent
local chooseCrewRemote = remotes:WaitForChild("ChooseCrew") :: RemoteEvent
local knockbackRemote = remotes:WaitForChild("Knockback") :: RemoteEvent

local FONT = Enum.Font.GothamBold
local FONT_LIGHT = Enum.Font.Gotham
local PANEL = Color3.fromRGB(22, 22, 26)
local WHITE = Color3.new(1, 1, 1)
local KIND_COLORS = {
	info = Color3.fromRGB(235, 235, 235),
	respect = Color3.fromRGB(150, 230, 140),
	rank = Color3.fromRGB(255, 210, 90),
	ko = Color3.fromRGB(255, 120, 110),
	capture = Color3.fromRGB(255, 170, 80),
	crew = Color3.fromRGB(150, 200, 255),
}

local function make(className: string, props: { [string]: any }, parent: Instance?): any
	local instance = Instance.new(className)
	for key, value in props do
		(instance :: any)[key] = value
	end
	if parent then
		instance.Parent = parent
	end
	return instance
end

local function corner(parent: Instance, radius: number?)
	make("UICorner", { CornerRadius = UDim.new(0, radius or 8) }, parent)
end

local function label(parent: Instance, props: { [string]: any }): TextLabel
	local base = {
		BackgroundTransparency = 1,
		Font = FONT,
		TextColor3 = WHITE,
		TextSize = 16,
		TextXAlignment = Enum.TextXAlignment.Left,
	}
	for key, value in props do
		base[key] = value
	end
	return make("TextLabel", base, parent)
end

local function bar(parent: Instance, position: UDim2, size: UDim2): Frame
	local back = make("Frame", {
		Position = position,
		Size = size,
		BackgroundColor3 = Color3.fromRGB(55, 55, 60),
		BorderSizePixel = 0,
	}, parent)
	corner(back, 4)
	local fill = make("Frame", { Size = UDim2.fromScale(0, 1), BackgroundColor3 = WHITE, BorderSizePixel = 0 }, back)
	corner(fill, 4)
	return fill
end

local gui = make("ScreenGui", {
	Name = "Ulitsa87Hud",
	ResetOnSpawn = false,
	ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
}, player:WaitForChild("PlayerGui"))

-- Масштаб под размер экрана (телефон / компьютер).
local scales: { UIScale } = {}
local function scaled(frame: GuiObject)
	table.insert(scales, make("UIScale", {}, frame))
end
local function updateScale()
	local camera = workspace.CurrentCamera
	local height = camera and camera.ViewportSize.Y or 800
	for _, scale in scales do
		scale.Scale = math.clamp(height / 820, 0.55, 1)
	end
end

------------------------------------------------------------------ статус слева
local status = make("Frame", {
	Position = UDim2.fromOffset(12, 12),
	Size = UDim2.fromOffset(270, 150),
	BackgroundColor3 = PANEL,
	BackgroundTransparency = 0.25,
}, gui)
corner(status)
scaled(status)

label(status, {
	Text = Config.GameName,
	Font = Enum.Font.GothamBlack,
	TextSize = 22,
	Position = UDim2.fromOffset(12, 8),
	Size = UDim2.fromOffset(246, 26),
})
local crewLabel = label(status, { Position = UDim2.fromOffset(12, 38), Size = UDim2.fromOffset(246, 20) })
local rankLabel = label(status, { Font = FONT_LIGHT, Position = UDim2.fromOffset(12, 60), Size = UDim2.fromOffset(246, 20) })
local respectLabel =
	label(status, { Font = FONT_LIGHT, TextSize = 14, Position = UDim2.fromOffset(12, 82), Size = UDim2.fromOffset(246, 18) })
local respectBar = bar(status, UDim2.fromOffset(12, 102), UDim2.fromOffset(246, 8))
respectBar.BackgroundColor3 = KIND_COLORS.rank

local switchButton = make("TextButton", {
	Position = UDim2.fromOffset(12, 116),
	Size = UDim2.fromOffset(246, 26),
	BackgroundColor3 = Color3.fromRGB(60, 60, 68),
	Font = FONT,
	TextSize = 15,
	TextColor3 = WHITE,
	Text = "Сменить район",
}, status)
corner(switchButton, 6)

------------------------------------------------------------------ выбор района
local crewPanel = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.5),
	Size = UDim2.fromOffset(440, 380),
	BackgroundColor3 = PANEL,
	BackgroundTransparency = 0.08,
	Visible = false,
}, gui)
corner(crewPanel, 12)
scaled(crewPanel)

label(crewPanel, {
	Text = "Выбери район",
	Font = Enum.Font.GothamBlack,
	TextSize = 26,
	TextXAlignment = Enum.TextXAlignment.Center,
	Position = UDim2.fromOffset(0, 14),
	Size = UDim2.new(1, 0, 0, 30),
})
label(crewPanel, {
	Text = "Свои своих не бьют. Держите дворы, рынок и ДК — за каждую территорию району капает уважение.",
	Font = FONT_LIGHT,
	TextSize = 15,
	TextWrapped = true,
	TextXAlignment = Enum.TextXAlignment.Center,
	TextColor3 = Color3.fromRGB(200, 200, 200),
	Position = UDim2.fromOffset(20, 48),
	Size = UDim2.new(1, -40, 0, 40),
})

local closeButton = make("TextButton", {
	AnchorPoint = Vector2.new(1, 0),
	Position = UDim2.new(1, -10, 0, 10),
	Size = UDim2.fromOffset(30, 30),
	BackgroundColor3 = Color3.fromRGB(60, 60, 68),
	Font = FONT,
	TextSize = 18,
	TextColor3 = WHITE,
	Text = "X",
}, crewPanel)
corner(closeButton, 6)

local allCrews = table.clone(Config.Crews)
table.insert(allCrews, Config.Loners)

local crewButtons: { [string]: TextButton } = {}
for i, crew in allCrews do
	local button = make("TextButton", {
		Position = UDim2.fromOffset(20, 96 + (i - 1) * 66),
		Size = UDim2.new(1, -40, 0, 56),
		BackgroundColor3 = crew.Color.Color:Lerp(Color3.new(0, 0, 0), 0.35),
		AutoButtonColor = true,
		Font = FONT,
		TextSize = 20,
		TextColor3 = WHITE,
		Text = crew.Name,
	}, crewPanel)
	corner(button, 8)
	crewButtons[crew.Id] = button
	button.Activated:Connect(function()
		chooseCrewRemote:FireServer(crew.Id)
		crewPanel.Visible = false
	end)
end

switchButton.Activated:Connect(function()
	crewPanel.Visible = not crewPanel.Visible
end)
closeButton.Activated:Connect(function()
	crewPanel.Visible = false
end)

------------------------------------------------------------------ территории справа
local zonesPanel = make("Frame", {
	AnchorPoint = Vector2.new(1, 0),
	Position = UDim2.new(1, -12, 0, 12),
	Size = UDim2.fromOffset(230, 40 + #Config.Zones * 48),
	BackgroundColor3 = PANEL,
	BackgroundTransparency = 0.25,
}, gui)
corner(zonesPanel)
scaled(zonesPanel)
label(zonesPanel, {
	Text = "Территории",
	Font = Enum.Font.GothamBlack,
	TextSize = 18,
	Position = UDim2.fromOffset(12, 8),
	Size = UDim2.fromOffset(206, 24),
})

type ZoneRow = { Status: TextLabel, Bar: Frame }
local zoneRows: { [string]: ZoneRow } = {}
for i, zone in Config.Zones do
	local y = 36 + (i - 1) * 48
	label(zonesPanel, { Text = zone.Name, TextSize = 15, Position = UDim2.fromOffset(12, y), Size = UDim2.fromOffset(206, 18) })
	local zoneStatus =
		label(zonesPanel, { Font = FONT_LIGHT, TextSize = 13, Position = UDim2.fromOffset(12, y + 18), Size = UDim2.fromOffset(206, 16) })
	local zoneBar = bar(zonesPanel, UDim2.fromOffset(12, y + 36), UDim2.fromOffset(206, 5))
	zoneRows[zone.Id] = { Status = zoneStatus, Bar = zoneBar }
end

------------------------------------------------------------------ сообщения сверху
local feed = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 0),
	Position = UDim2.new(0.5, 0, 0, 10),
	Size = UDim2.fromOffset(520, 200),
	BackgroundTransparency = 1,
}, gui)
scaled(feed)
make("UIListLayout", {
	HorizontalAlignment = Enum.HorizontalAlignment.Center,
	SortOrder = Enum.SortOrder.LayoutOrder,
	Padding = UDim.new(0, 4),
}, feed)

local messageCount = 0
local function showMessage(text: string, kind: string)
	messageCount += 1
	local message = label(feed, {
		Text = text,
		TextSize = 17,
		TextXAlignment = Enum.TextXAlignment.Center,
		TextColor3 = KIND_COLORS[kind] or WHITE,
		TextWrapped = true,
		BackgroundTransparency = 0.35,
		BackgroundColor3 = PANEL,
		Size = UDim2.fromOffset(500, 30),
		LayoutOrder = messageCount,
	})
	corner(message, 6)

	local messages = {}
	for _, child in feed:GetChildren() do
		if child:IsA("TextLabel") then
			table.insert(messages, child)
		end
	end
	if #messages > 5 then
		table.sort(messages, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		messages[1]:Destroy()
	end

	task.delay(4, function()
		if message.Parent then
			local tween = TweenService:Create(message, TweenInfo.new(0.6), { TextTransparency = 1, BackgroundTransparency = 1 })
			tween:Play()
			tween.Completed:Wait()
			message:Destroy()
		end
	end)
end

notifyRemote.OnClientEvent:Connect(function(text: any, kind: any)
	if type(text) == "string" then
		showMessage(text, if type(kind) == "string" then kind else "info")
	end
end)

------------------------------------------------------------------ удары и нокаут
local flash = make("Frame", {
	Size = UDim2.fromScale(1, 1),
	BackgroundColor3 = Color3.fromRGB(200, 20, 20),
	BackgroundTransparency = 1,
	ZIndex = 0,
}, gui)

local koLabel = label(gui, {
	AnchorPoint = Vector2.new(0.5, 0.5),
	Position = UDim2.fromScale(0.5, 0.42),
	Size = UDim2.fromOffset(500, 140),
	Font = Enum.Font.GothamBlack,
	TextSize = 50,
	TextXAlignment = Enum.TextXAlignment.Center,
	TextColor3 = Color3.fromRGB(255, 90, 80),
	TextStrokeTransparency = 0.3,
	Text = "НОКАУТ",
	Visible = false,
})
scaled(koLabel)

local function onCharacter(character: Model)
	koLabel.Visible = false
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	local lastHealth = humanoid.Health
	humanoid.HealthChanged:Connect(function(health)
		if health < lastHealth then
			flash.BackgroundTransparency = 0.65
			TweenService:Create(flash, TweenInfo.new(0.35), { BackgroundTransparency = 1 }):Play()
		end
		lastHealth = health
	end)
	humanoid.Died:Connect(function()
		koLabel.Visible = true
		for left = Config.Combat.RespawnTime, 1, -1 do
			if player.Character ~= character then
				break
			end
			koLabel.Text = string.format("НОКАУТ\n%d", left)
			task.wait(1)
		end
	end)
end

player.CharacterAdded:Connect(onCharacter)
if player.Character then
	task.spawn(onCharacter, player.Character)
end

knockbackRemote.OnClientEvent:Connect(function(velocity: any)
	if typeof(velocity) ~= "Vector3" then
		return
	end
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if root and root:IsA("BasePart") then
		root.AssemblyLinearVelocity += velocity + Vector3.new(0, 16, 0)
	end
end)

------------------------------------------------------------------ обновление
local function crewOf(target: Player): string
	local team = target.Team
	local id = team and team:GetAttribute("CrewId")
	return if type(id) == "string" then id else Config.Loners.Id
end

local function refresh()
	local crew = Config.GetCrew(crewOf(player)) or Config.Loners
	crewLabel.Text = "Район: " .. crew.Name
	crewLabel.TextColor3 = crew.Color.Color:Lerp(WHITE, 0.35)

	local stats = player:FindFirstChild("leaderstats")
	local respectValue = stats and stats:FindFirstChild("Уважение")
	local respect = if respectValue and respectValue:IsA("IntValue") then respectValue.Value else 0
	local index, rank = Config.GetRank(respect)
	local nextRank = Config.Ranks[index + 1]
	rankLabel.Text = "Ранг: " .. rank.Name
	if nextRank then
		respectLabel.Text = string.format("Уважение: %d / %d → %s", respect, nextRank.Min, nextRank.Name)
		respectBar.Size = UDim2.fromScale(math.clamp((respect - rank.Min) / (nextRank.Min - rank.Min), 0, 1), 1)
	else
		respectLabel.Text = string.format("Уважение: %d (высший ранг)", respect)
		respectBar.Size = UDim2.fromScale(1, 1)
	end

	local counts: { [string]: number } = {}
	for _, other in Players:GetPlayers() do
		local id = crewOf(other)
		counts[id] = (counts[id] or 0) + 1
	end
	for _, c in allCrews do
		crewButtons[c.Id].Text = string.format("%s  ·  игроков: %d", c.Name, counts[c.Id] or 0)
	end

	local zonesFolder = workspace:FindFirstChild("Zones")
	for _, zone in Config.Zones do
		local row = zoneRows[zone.Id]
		local zoneModel = zonesFolder and zonesFolder:FindFirstChild(zone.Id)
		if zoneModel then
			local owner = Config.GetCrew(zoneModel:GetAttribute("Owner"))
			local capturer = Config.GetCrew(zoneModel:GetAttribute("Capturer"))
			local progress = zoneModel:GetAttribute("Progress") or 0
			if zoneModel:GetAttribute("Contested") then
				row.Status.Text = "Драка за точку!"
				row.Status.TextColor3 = KIND_COLORS.ko
			elseif capturer then
				row.Status.Text = string.format("Захватывают %s: %d%%", capturer.Name, progress)
				row.Status.TextColor3 = capturer.Color.Color:Lerp(WHITE, 0.3)
			elseif owner then
				row.Status.Text = "Держат " .. owner.Name
				row.Status.TextColor3 = owner.Color.Color:Lerp(WHITE, 0.3)
			else
				row.Status.Text = "Ничья"
				row.Status.TextColor3 = Color3.fromRGB(190, 190, 190)
			end
			row.Bar.Size = UDim2.fromScale(progress / 100, 1)
			row.Bar.BackgroundColor3 = if capturer then capturer.Color.Color else WHITE
		end
	end
end

updateScale()
task.spawn(function()
	while true do
		updateScale()
		refresh()
		task.wait(0.3)
	end
end)

task.delay(1.5, function()
	crewPanel.Visible = true
end)
