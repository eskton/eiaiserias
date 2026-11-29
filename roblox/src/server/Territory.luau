-- Территории: захват точек районами и доход с них.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Crews = require(script.Parent:WaitForChild("Crews"))
local PlayerData = require(script.Parent:WaitForChild("PlayerData"))

local Territory = {}

type State = {
	Zone: Config.Zone,
	Owner: string, -- Id района или ""
	Capturer: string, -- кто сейчас захватывает, или ""
	Progress: number, -- 0..100
	Contested: boolean,
	Model: Model,
	Ring: BasePart,
	Flag: BasePart,
	Title: TextLabel,
	Status: TextLabel,
	Bar: Frame,
}

local states: { State } = {}

local NEUTRAL_COLOR = Color3.fromRGB(235, 235, 235)

local function crewColor(id: string): Color3
	local crew = Config.GetCrew(id)
	return crew and crew.Color.Color or NEUTRAL_COLOR
end

local function crewName(id: string): string
	local crew = Config.GetCrew(id)
	return crew and crew.Name or "никто"
end

local function makePart(props: { [string]: any }): Part
	local part = Instance.new("Part")
	part.Anchored = true
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	for key, value in props do
		(part :: any)[key] = value
	end
	return part
end

local function makeLabel(parent: Instance, y: number, height: number): TextLabel
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.Size = UDim2.new(1, 0, height, 0)
	label.Position = UDim2.new(0, 0, y, 0)
	label.Font = Enum.Font.GothamBold
	label.TextScaled = true
	label.TextColor3 = Color3.new(1, 1, 1)
	label.TextStrokeTransparency = 0.4
	label.Parent = parent
	return label
end

local function buildZone(zone: Config.Zone, folder: Folder): State
	local model = Instance.new("Model")
	model.Name = zone.Id
	model:SetAttribute("DisplayName", zone.Name)

	local ring = makePart({
		Name = "Ring",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.3, zone.Radius * 2, zone.Radius * 2),
		CFrame = CFrame.new(zone.Center + Vector3.new(0, 0.55, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		Material = Enum.Material.Neon,
		Transparency = 0.82,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
		Parent = model,
	})

	makePart({
		Name = "Pole",
		Size = Vector3.new(0.5, 20, 0.5),
		CFrame = CFrame.new(zone.Center + Vector3.new(0, 10, 0)),
		Color = Color3.fromRGB(90, 90, 95),
		Material = Enum.Material.Metal,
		Parent = model,
	})

	local flag = makePart({
		Name = "Flag",
		Size = Vector3.new(5, 3, 0.2),
		CFrame = CFrame.new(zone.Center + Vector3.new(2.75, 18, 0)),
		Material = Enum.Material.Fabric,
		CanCollide = false,
		Parent = model,
	})

	local billboard = Instance.new("BillboardGui")
	billboard.Name = "Info"
	billboard.Size = UDim2.fromOffset(240, 78)
	billboard.StudsOffset = Vector3.new(0, 4.5, 0)
	billboard.MaxDistance = 260
	billboard.Adornee = flag
	billboard.Parent = flag

	local title = makeLabel(billboard, 0, 0.4)
	title.Text = zone.Name
	local status = makeLabel(billboard, 0.42, 0.3)
	status.Font = Enum.Font.Gotham

	local barBack = Instance.new("Frame")
	barBack.Size = UDim2.new(0.8, 0, 0.14, 0)
	barBack.Position = UDim2.new(0.1, 0, 0.8, 0)
	barBack.BackgroundColor3 = Color3.fromRGB(30, 30, 30)
	barBack.BackgroundTransparency = 0.3
	barBack.BorderSizePixel = 0
	barBack.Parent = billboard

	local bar = Instance.new("Frame")
	bar.Size = UDim2.new(0, 0, 1, 0)
	bar.BorderSizePixel = 0
	bar.Parent = barBack

	model.Parent = folder

	return {
		Zone = zone,
		Owner = zone.StartOwner or "",
		Capturer = "",
		Progress = 0,
		Contested = false,
		Model = model,
		Ring = ring,
		Flag = flag,
		Title = title,
		Status = status,
		Bar = bar,
	}
end

-- Записать состояние в атрибуты (их читает интерфейс игроков) и перекрасить флаг.
local function apply(state: State)
	local model = state.Model
	model:SetAttribute("Owner", state.Owner)
	model:SetAttribute("Capturer", state.Capturer)
	model:SetAttribute("Progress", math.floor(state.Progress))
	model:SetAttribute("Contested", state.Contested)

	local color = crewColor(state.Owner)
	state.Ring.Color = color
	state.Flag.Color = color

	if state.Contested then
		state.Status.Text = "ДРАКА ЗА ТОЧКУ!"
		state.Status.TextColor3 = Color3.fromRGB(255, 90, 90)
	elseif state.Capturer ~= "" then
		state.Status.Text = string.format("Захватывают %s: %d%%", crewName(state.Capturer), math.floor(state.Progress))
		state.Status.TextColor3 = crewColor(state.Capturer)
	else
		state.Status.Text = state.Owner ~= "" and ("Держат " .. crewName(state.Owner)) or "Ничья территория"
		state.Status.TextColor3 = Color3.new(1, 1, 1)
	end
	state.Bar.Size = UDim2.new(state.Progress / 100, 0, 1, 0)
	state.Bar.BackgroundColor3 = crewColor(state.Capturer)
end

-- Кто из районов стоит на точке: { [IdРайона] = {игроки} }.
local function crewsInZone(zone: Config.Zone): { [string]: { Player } }
	local result: { [string]: { Player } } = {}
	for _, player in Players:GetPlayers() do
		if Crews.IsInCrew(player) then
			local character = player.Character
			local humanoid = character and character:FindFirstChildOfClass("Humanoid")
			local root = character and character:FindFirstChild("HumanoidRootPart")
			if humanoid and humanoid.Health > 0 and root and root:IsA("BasePart") then
				local offset = root.Position - zone.Center
				local flat = Vector3.new(offset.X, 0, offset.Z)
				if flat.Magnitude <= zone.Radius and math.abs(offset.Y) < 25 then
					local id = Crews.GetCrewId(player)
					local list = result[id]
					if not list then
						list = {}
						result[id] = list
					end
					table.insert(list, player)
				end
			end
		end
	end
	return result
end

local function capture(state: State, id: string, capturers: { Player })
	state.Owner = id
	state.Capturer = ""
	state.Progress = 0
	PlayerData.NotifyAll(string.format("%s захватили: %s", crewName(id), state.Zone.Name), "capture")
	for _, player in capturers do
		PlayerData.AddRespect(player, Config.Territory.CaptureRespect, "захват территории")
	end
end

local function step(state: State, dt: number)
	local present = crewsInZone(state.Zone)
	local ids = {}
	for id in present do
		table.insert(ids, id)
	end
	state.Contested = #ids > 1

	if #ids == 1 then
		local id = ids[1]
		local speed = (100 / Config.Territory.CaptureTime) * (1 + 0.5 * (#present[id] - 1))
		if id == state.Owner then
			-- Хозяева на месте: сбивают чужой захват.
			state.Progress = math.max(0, state.Progress - speed * dt)
			if state.Progress == 0 then
				state.Capturer = ""
			end
		elseif state.Capturer ~= "" and state.Capturer ~= id then
			-- Сначала надо сбить прогресс другого района.
			state.Progress = math.max(0, state.Progress - speed * dt)
			if state.Progress == 0 then
				state.Capturer = id
			end
		else
			state.Capturer = id
			state.Progress = math.min(100, state.Progress + speed * dt)
			if state.Progress >= 100 then
				capture(state, id, present[id])
			end
		end
	elseif #ids == 0 then
		state.Progress = math.max(0, state.Progress - Config.Territory.DecayPerSecond * dt)
		if state.Progress == 0 then
			state.Capturer = ""
		end
	end

	apply(state)
end

local function payIncome()
	local owned: { [string]: number } = {}
	for _, state in states do
		if state.Owner ~= "" then
			owned[state.Owner] = (owned[state.Owner] or 0) + 1
		end
	end
	for _, player in Players:GetPlayers() do
		local count = owned[Crews.GetCrewId(player)]
		if count and count > 0 then
			PlayerData.AddRespect(
				player,
				count * Config.Territory.IncomeRespect,
				string.format("территории района (%d)", count)
			)
		end
	end
end

function Territory.Init()
	local folder = Instance.new("Folder")
	folder.Name = "Zones"
	folder.Parent = workspace

	for _, zone in Config.Zones do
		local state = buildZone(zone, folder)
		table.insert(states, state)
		apply(state)
	end

	task.spawn(function()
		local sinceIncome = 0
		while true do
			local dt = task.wait(1)
			for _, state in states do
				step(state, dt)
			end
			sinceIncome += dt
			if sinceIncome >= Config.Territory.IncomeInterval then
				sinceIncome = 0
				payIncome()
			end
		end
	end)
end

return Territory
