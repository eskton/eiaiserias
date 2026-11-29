-- Строит карту: дворы с пятиэтажками, гаражи-штабы, рынок, ДК, вокзал, завод, реку.
-- Карту можно «запечь» в редакторе, чтобы двигать её руками:
-- в Command Bar выполни  require(game.ServerScriptService.Server.MapBuilder).Build()

local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))

local MapBuilder = {}

local MAP_SIZE = 800
local FLOOR_HEIGHT = 8

local ASPHALT = Color3.fromRGB(68, 68, 72)
local GRASS = Color3.fromRGB(96, 112, 62)
local WARM = Color3.fromRGB(255, 212, 140)
local DARK_GLASS = Color3.fromRGB(38, 44, 54)
local DOOR = Color3.fromRGB(92, 64, 44)
local CONCRETE = Color3.fromRGB(150, 150, 150)
local METAL = Color3.fromRGB(95, 98, 100)
local BOARD = Color3.fromRGB(120, 86, 56)
local PANEL_COLORS = {
	Color3.fromRGB(198, 190, 172),
	Color3.fromRGB(176, 178, 170),
	Color3.fromRGB(205, 186, 160),
	Color3.fromRGB(168, 176, 182),
}

local function part(
	parent: Instance,
	size: Vector3,
	cframe: CFrame,
	color: Color3,
	material: Enum.Material?,
	props: { [string]: any }?
): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.Size = size
	p.CFrame = cframe
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if props then
		for key, value in props do
			(p :: any)[key] = value
		end
	end
	p.Parent = parent
	return p
end

local function model(parent: Instance, name: string): Model
	local m = Instance.new("Model")
	m.Name = name
	m.Parent = parent
	return m
end

-- Вертикальный цилиндр (в Roblox ось цилиндра — X, поэтому поворачиваем).
local function column(parent: Instance, base: Vector3, height: number, diameter: number, color: Color3, material: Enum.Material?)
	return part(
		parent,
		Vector3.new(height, diameter, diameter),
		CFrame.new(base + Vector3.new(0, height / 2, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		color,
		material,
		{ Shape = Enum.PartType.Cylinder }
	)
end

-- Плоский круг на земле.
local function disc(parent: Instance, center: Vector3, radius: number, color: Color3, material: Enum.Material?, props: { [string]: any }?)
	local p = part(
		parent,
		Vector3.new(0.3, radius * 2, radius * 2),
		CFrame.new(center + Vector3.new(0, 0.15, 0)) * CFrame.Angles(0, 0, math.rad(90)),
		color,
		material,
		props
	)
	p.Shape = Enum.PartType.Cylinder
	return p
end

local function sign(parent: Instance, cframe: CFrame, size: Vector3, text: string, background: Color3)
	local board = part(parent, size, cframe, background, Enum.Material.SmoothPlastic)
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.PixelsPerStud = 25
	gui.Parent = board
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Font = Enum.Font.GothamBlack
	label.TextScaled = true
	label.TextColor3 = Color3.fromRGB(250, 245, 230)
	label.Text = text
	label.Parent = gui
	return board
end

-- Панельная пятиэтажка. cf — центр основания, подъезды смотрят по cf.LookVector.
local function panelHouse(parent: Instance, cf: CFrame, length: number, floors: number, rng: Random)
	local house = model(parent, "Пятиэтажка")
	local depth = 16
	local height = floors * FLOOR_HEIGHT
	part(
		house,
		Vector3.new(length, height, depth),
		cf * CFrame.new(0, height / 2, 0),
		PANEL_COLORS[rng:NextInteger(1, #PANEL_COLORS)],
		Enum.Material.Concrete
	)
	part(house, Vector3.new(length + 1, 1, depth + 1), cf * CFrame.new(0, height + 0.5, 0), Color3.fromRGB(62, 62, 64), Enum.Material.Slate)

	local doors = {}
	for i = 1, 3 do
		local x = -length / 2 + i * length / 4
		table.insert(doors, x)
		part(house, Vector3.new(4, 7, 0.4), cf * CFrame.new(x, 3.5, -(depth / 2 + 0.2)), DOOR, Enum.Material.Wood)
		part(house, Vector3.new(6, 0.5, 3), cf * CFrame.new(x, 7.5, -(depth / 2 + 1.5)), CONCRETE, Enum.Material.Concrete)
	end

	local columns = math.floor(length / 8)
	for floor = 0, floors - 1 do
		for c = 0, columns - 1 do
			local x = -length / 2 + 4 + c * 8
			local y = floor * FLOOR_HEIGHT + 4.5
			for _, side in { -1, 1 } do
				local nearDoor = false
				if floor == 0 and side == -1 then
					for _, doorX in doors do
						if math.abs(doorX - x) < 4 then
							nearDoor = true
						end
					end
				end
				if not nearDoor then
					local lit = rng:NextNumber() < 0.3
					part(
						house,
						Vector3.new(3.2, 3.6, 0.3),
						cf * CFrame.new(x, y, side * (depth / 2 + 0.1)),
						lit and WARM or DARK_GLASS,
						lit and Enum.Material.Neon or Enum.Material.Glass,
						{ CanCollide = false }
					)
				end
			end
		end
	end
end

local function tree(parent: Instance, position: Vector3, rng: Random)
	local leaves = { Color3.fromRGB(196, 120, 40), Color3.fromRGB(210, 170, 50), Color3.fromRGB(110, 130, 60) }
	part(parent, Vector3.new(1.6, 10, 1.6), CFrame.new(position + Vector3.new(0, 5, 0)), Color3.fromRGB(86, 64, 46), Enum.Material.Wood)
	part(
		parent,
		Vector3.new(12, 12, 12),
		CFrame.new(position + Vector3.new(0, 13, 0)),
		leaves[rng:NextInteger(1, #leaves)],
		Enum.Material.Grass,
		{
			Shape = Enum.PartType.Ball,
			CanCollide = false,
		}
	)
end

local function bench(parent: Instance, cf: CFrame)
	part(parent, Vector3.new(6, 0.5, 2), cf * CFrame.new(0, 1.6, 0), BOARD, Enum.Material.WoodPlanks)
	part(parent, Vector3.new(6, 1.6, 0.4), cf * CFrame.new(0, 2.6, 0.9), BOARD, Enum.Material.WoodPlanks)
	part(parent, Vector3.new(0.5, 1.6, 1.6), cf * CFrame.new(-2.6, 0.8, 0), METAL, Enum.Material.Metal)
	part(parent, Vector3.new(0.5, 1.6, 1.6), cf * CFrame.new(2.6, 0.8, 0), METAL, Enum.Material.Metal)
end

local function streetLamp(parent: Instance, position: Vector3)
	part(parent, Vector3.new(0.6, 14, 0.6), CFrame.new(position + Vector3.new(0, 7, 0)), METAL, Enum.Material.Metal)
	local lamp = part(
		parent,
		Vector3.new(1.6, 0.8, 1.6),
		CFrame.new(position + Vector3.new(0, 14.2, 0)),
		WARM,
		Enum.Material.Neon,
		{ CanCollide = false }
	)
	local light = Instance.new("PointLight")
	light.Range = 28
	light.Brightness = 2
	light.Color = WARM
	light.Parent = lamp
end

-- Фонари вдоль линии от a до b, с отступами от концов.
local function lampRow(parent: Instance, a: Vector3, b: Vector3, startGap: number, endGap: number)
	local offset = b - a
	local length = offset.Magnitude
	local dir = offset.Unit
	local side = dir:Cross(Vector3.yAxis) * 7
	local distance = startGap
	local flip = 1
	while distance <= length - endGap do
		streetLamp(parent, a + dir * distance + side * flip)
		distance += 32
		flip = -flip
	end
end

local function hockeyBox(parent: Instance, cf: CFrame)
	local w, l = 26, 40
	for _, sx in { -1, 1 } do
		for _, sz in { -1, 1 } do
			part(
				parent,
				Vector3.new(0.6, 3.5, l / 2 - 4),
				cf * CFrame.new(sx * w / 2, 1.75, sz * (l / 4 + 2)),
				BOARD,
				Enum.Material.WoodPlanks
			)
			part(
				parent,
				Vector3.new(w / 2 - 4, 3.5, 0.6),
				cf * CFrame.new(sx * (w / 4 + 2), 1.75, sz * l / 2),
				BOARD,
				Enum.Material.WoodPlanks
			)
		end
	end
end

local function buildYard(parent: Instance, crew: Config.Crew, rng: Random)
	local yard = model(parent, "Двор_" .. crew.Id)
	local center = crew.Yard
	local toCenter = Vector3.new(-center.X, 0, -center.Z)
	local forward = if toCenter.Magnitude > 1 then toCenter.Unit else Vector3.new(0, 0, -1)
	local right = forward:Cross(Vector3.yAxis)
	local cf = CFrame.lookAt(center, center + forward)

	part(yard, Vector3.new(104, 0.4, 104), cf * CFrame.new(0, 0.2, 0), GRASS, Enum.Material.Grass)

	local back = center - forward * 64
	panelHouse(yard, CFrame.lookAt(back, back + forward), 80, 5, rng)
	for _, s in { -1, 1 } do
		local pos = center + right * 64 * s
		panelHouse(yard, CFrame.lookAt(pos, pos - right * s), 80, 5, rng)
	end

	hockeyBox(yard, cf)
	bench(yard, cf * CFrame.new(-19, 0, 0) * CFrame.Angles(0, math.rad(-90), 0))
	bench(yard, cf * CFrame.new(19, 0, 0) * CFrame.Angles(0, math.rad(90), 0))
	for _, p in { Vector3.new(-40, 0, -25), Vector3.new(40, 0, -25), Vector3.new(-40, 0, 28), Vector3.new(40, 0, 28) } do
		tree(yard, cf:PointToWorldSpace(p), rng)
	end
end

-- Гаражи-штаб района и точки появления.
local function buildBase(parent: Instance, crew: Config.Crew)
	local base = model(parent, "Штаб_" .. crew.Id)
	local toYard = Vector3.new(crew.Yard.X - crew.Base.X, 0, crew.Yard.Z - crew.Base.Z)
	local facing = if toYard.Magnitude > 1 then toYard.Unit else Vector3.new(0, 0, -1)
	local cf = CFrame.lookAt(crew.Base, crew.Base + facing)
	local doorColor = crew.Color.Color:Lerp(Color3.new(0, 0, 0), 0.25)

	for i = 0, 3 do
		local x = -21 + i * 14
		part(base, Vector3.new(12, 9, 16), cf * CFrame.new(x, 4.5, 16), METAL, Enum.Material.CorrodedMetal)
		part(base, Vector3.new(10, 7.5, 0.3), cf * CFrame.new(x, 3.75, 7.85), doorColor, Enum.Material.Metal)
	end
	part(base, Vector3.new(58, 0.8, 18), cf * CFrame.new(0, 9.4, 16), Color3.fromRGB(55, 55, 58), Enum.Material.Slate)
	sign(base, cf * CFrame.new(0, 12.5, 8), Vector3.new(36, 5, 0.4), "ШТАБ · " .. string.upper(crew.Name), doorColor)

	disc(base, crew.Base, Config.Combat.SafeRadius, crew.Color.Color, Enum.Material.Neon, {
		Transparency = 0.88,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	})

	for _, x in { -6, 6 } do
		local spawn = Instance.new("SpawnLocation")
		spawn.Anchored = true
		spawn.Size = Vector3.new(8, 1, 8)
		spawn.CFrame = cf * CFrame.new(x, 0.5, -4)
		spawn.TeamColor = crew.Color
		spawn.BrickColor = crew.Color
		spawn.Neutral = false
		spawn.AllowTeamChangeOnTouch = false
		spawn.Duration = 3
		spawn.TopSurface = Enum.SurfaceType.Smooth
		spawn.Parent = base
	end
end

-- Остановка для одиночек.
local function buildBusStop(parent: Instance)
	local stop = model(parent, "Остановка")
	local pos = Config.Loners.Base
	local facing = Vector3.new(-pos.X, 0, -pos.Z).Unit
	local cf = CFrame.lookAt(pos, pos + facing)
	part(stop, Vector3.new(14, 0.6, 6), cf * CFrame.new(0, 8, 4), Color3.fromRGB(70, 110, 90), Enum.Material.Metal)
	part(
		stop,
		Vector3.new(14, 7.5, 0.4),
		cf * CFrame.new(0, 4, 7),
		Color3.fromRGB(150, 190, 200),
		Enum.Material.Glass,
		{ Transparency = 0.4 }
	)
	bench(stop, cf * CFrame.new(0, 0, 5))
	sign(stop, cf * CFrame.new(-9, 9, 4), Vector3.new(3, 3, 0.3), "А", Color3.fromRGB(40, 120, 70))

	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(8, 1, 8)
	spawn.CFrame = cf * CFrame.new(0, 0.5, -6)
	spawn.TeamColor = Config.Loners.Color
	spawn.BrickColor = Config.Loners.Color
	spawn.Neutral = false
	spawn.AllowTeamChangeOnTouch = false
	spawn.Duration = 3
	spawn.Parent = stop
end

local function buildMarket(parent: Instance)
	local market = model(parent, "Рынок")
	disc(market, Vector3.zero, 44, Color3.fromRGB(120, 116, 110), Enum.Material.Concrete)
	local colors = {
		Color3.fromRGB(180, 70, 60),
		Color3.fromRGB(70, 120, 170),
		Color3.fromRGB(200, 170, 60),
		Color3.fromRGB(90, 150, 90),
		Color3.fromRGB(170, 110, 170),
		Color3.fromRGB(210, 140, 70),
	}
	for i = 1, 6 do
		local angle = math.rad(i * 60)
		local pos = Vector3.new(math.cos(angle) * 24, 0, math.sin(angle) * 24)
		local cf = CFrame.lookAt(pos, Vector3.zero)
		part(market, Vector3.new(8, 7, 7), cf * CFrame.new(0, 3.5, 1.5), Color3.fromRGB(205, 200, 190), Enum.Material.Concrete)
		part(
			market,
			Vector3.new(9, 0.4, 4),
			cf * CFrame.new(0, 7.2, -3.5) * CFrame.Angles(math.rad(-12), 0, 0),
			colors[i],
			Enum.Material.Fabric
		)
		part(market, Vector3.new(8, 3, 1.4), cf * CFrame.new(0, 1.5, -2.6), BOARD, Enum.Material.WoodPlanks)
	end
end

local function buildDK(parent: Instance)
	local dk = model(parent, "ДК")
	local zone = Vector3.new(0, 0, -230)
	for _, z in Config.Zones do
		if z.Id == "DK" then
			zone = z.Center
		end
	end
	disc(dk, zone, 40, Color3.fromRGB(128, 124, 118), Enum.Material.Concrete)

	local pos = zone + Vector3.new(0, 0, -65)
	local cf = CFrame.lookAt(pos, pos + Vector3.new(0, 0, 1))
	part(dk, Vector3.new(80, 32, 36), cf * CFrame.new(0, 16, 0), Color3.fromRGB(214, 196, 168), Enum.Material.Concrete)
	part(dk, Vector3.new(62, 3, 12), cf * CFrame.new(0, 27.5, -23), Color3.fromRGB(230, 220, 200), Enum.Material.Concrete)
	for i = -2, 3 do
		column(
			dk,
			cf:PointToWorldSpace(Vector3.new(-27.5 + (i + 2) * 11, 0, -25)),
			26,
			3,
			Color3.fromRGB(236, 230, 214),
			Enum.Material.Marble
		)
	end
	for step = 0, 2 do
		part(
			dk,
			Vector3.new(64, 0.8, 14 - step * 3),
			cf * CFrame.new(0, 0.4 + step * 0.8, -24 + step * 1.5),
			CONCRETE,
			Enum.Material.Concrete
		)
	end
	sign(dk, cf * CFrame.new(0, 27.5, -29.3), Vector3.new(40, 3, 0.4), "ДК «ОКТЯБРЬ»", Color3.fromRGB(150, 40, 40))
end

local function buildFactory(parent: Instance)
	local factory = model(parent, "Завод")
	part(factory, Vector3.new(60, 28, 40), CFrame.new(-345, 14, -20), Color3.fromRGB(122, 62, 50), Enum.Material.Brick)
	part(factory, Vector3.new(61, 1, 41), CFrame.new(-345, 28.5, -20), Color3.fromRGB(60, 60, 62), Enum.Material.Slate)
	for i = 0, 9 do
		local color = if i % 2 == 0 then Color3.fromRGB(176, 50, 44) else Color3.fromRGB(230, 226, 220)
		column(factory, Vector3.new(-330, i * 9, 30), 9, 8, color, Enum.Material.Concrete)
	end
	sign(
		factory,
		CFrame.lookAt(Vector3.new(-314.6, 22, -20), Vector3.new(-300, 22, -20)),
		Vector3.new(30, 4, 0.4),
		"ЗАВОД",
		Color3.fromRGB(110, 40, 36)
	)
end

local function buildRiver(parent: Instance)
	local river = model(parent, "Река")
	part(river, Vector3.new(52, 0.5, MAP_SIZE), CFrame.new(374, 0.25, 0), Color3.fromRGB(48, 88, 126), Enum.Material.Glass, {
		Transparency = 0.2,
		CanCollide = false,
	})
	part(river, Vector3.new(0.4, 0.4, MAP_SIZE), CFrame.new(346, 3.5, 0), METAL, Enum.Material.Metal)
	part(river, Vector3.new(0.4, 0.4, MAP_SIZE), CFrame.new(346, 2, 0), METAL, Enum.Material.Metal)
	part(river, Vector3.new(1, 10, MAP_SIZE), CFrame.new(346, 5, 0), METAL, nil, { Transparency = 1 })
end

local function buildRailway(parent: Instance)
	local railway = model(parent, "Железная дорога")
	for x = -396, 396, 6 do
		part(railway, Vector3.new(2, 0.4, 10), CFrame.new(x, 0.2, 376), Color3.fromRGB(70, 52, 40), Enum.Material.Wood)
	end
	for _, z in { 373, 379 } do
		part(railway, Vector3.new(MAP_SIZE, 0.6, 0.5), CFrame.new(0, 0.7, z), METAL, Enum.Material.Metal)
	end
	local station = Vector3.new(-110, 0, 345)
	local cf = CFrame.lookAt(station, station + Vector3.new(0, 0, -1))
	part(railway, Vector3.new(50, 16, 20), cf * CFrame.new(0, 8, 0), Color3.fromRGB(196, 176, 120), Enum.Material.Concrete)
	sign(railway, cf * CFrame.new(0, 13, -10.3), Vector3.new(22, 3.5, 0.4), "ВОКЗАЛ", Color3.fromRGB(40, 70, 120))
end

function MapBuilder.SetupLighting()
	Lighting.ClockTime = 17.6
	Lighting.Brightness = 2
	Lighting.Ambient = Color3.fromRGB(60, 60, 70)
	Lighting.OutdoorAmbient = Color3.fromRGB(112, 106, 114)
	if not Lighting:FindFirstChildOfClass("Atmosphere") then
		local atmosphere = Instance.new("Atmosphere")
		atmosphere.Density = 0.36
		atmosphere.Offset = 0.1
		atmosphere.Color = Color3.fromRGB(196, 186, 176)
		atmosphere.Decay = Color3.fromRGB(104, 110, 124)
		atmosphere.Glare = 0.15
		atmosphere.Haze = 1.6
		atmosphere.Parent = Lighting
	end
	if not Lighting:FindFirstChild("Ulitsa87Grade") then
		local grade = Instance.new("ColorCorrectionEffect")
		grade.Name = "Ulitsa87Grade"
		grade.Saturation = -0.2
		grade.Contrast = 0.08
		grade.TintColor = Color3.fromRGB(255, 242, 228)
		grade.Parent = Lighting
	end
end

-- Строит карту, если её ещё нет. Возвращает модель Map.
function MapBuilder.Build(): Model
	local existing = workspace:FindFirstChild("Map")
	if existing and existing:IsA("Model") then
		return existing
	end

	local rng = Random.new(87)
	local map = Instance.new("Model")
	map.Name = "Map"

	part(map, Vector3.new(MAP_SIZE, 4, MAP_SIZE), CFrame.new(0, -2, 0), ASPHALT, Enum.Material.Asphalt)
	local half = MAP_SIZE / 2
	for _, wall in
		{
			{ Vector3.new(MAP_SIZE, 80, 2), Vector3.new(0, 40, half) },
			{ Vector3.new(MAP_SIZE, 80, 2), Vector3.new(0, 40, -half) },
			{ Vector3.new(2, 80, MAP_SIZE), Vector3.new(half, 40, 0) },
			{ Vector3.new(2, 80, MAP_SIZE), Vector3.new(-half, 40, 0) },
		}
	do
		part(map, wall[1], CFrame.new(wall[2]), ASPHALT, nil, { Transparency = 1, Name = "Граница" })
	end

	for _, crew in Config.Crews do
		buildYard(map, crew, rng)
		buildBase(map, crew)
	end
	buildBusStop(map)
	buildMarket(map)
	buildDK(map)
	buildFactory(map)
	buildRiver(map)
	buildRailway(map)

	local lamps = model(map, "Фонари")
	for _, crew in Config.Crews do
		lampRow(lamps, Vector3.zero, crew.Yard, 50, 58)
	end
	for _, zone in Config.Zones do
		if zone.Id == "DK" then
			lampRow(lamps, Vector3.zero, zone.Center, 50, 44)
		end
	end
	lampRow(lamps, Vector3.zero, Config.Loners.Base, 50, 14)

	MapBuilder.SetupLighting()
	map.Parent = workspace
	return map
end

return MapBuilder
