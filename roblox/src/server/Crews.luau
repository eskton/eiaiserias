-- Команды-районы: создание Teams и помощники «кто за какой район».

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Teams = game:GetService("Teams")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))

local Crews = {}

local teamsById: { [string]: Team } = {}

local function makeTeam(crew)
	local team = Instance.new("Team")
	team.Name = crew.Name
	team.TeamColor = crew.Color
	team.AutoAssignable = false
	team:SetAttribute("CrewId", crew.Id)
	team.Parent = Teams
	teamsById[crew.Id] = team
end

function Crews.Init()
	for _, crew in Config.Crews do
		makeTeam(crew)
	end
	makeTeam(Config.Loners)
end

function Crews.GetTeam(id: string): Team?
	return teamsById[id]
end

-- Id района игрока ("Zavod", "Reka", ...) или "Loners".
function Crews.GetCrewId(player: Player): string
	local team = player.Team
	if team then
		local id = team:GetAttribute("CrewId")
		if type(id) == "string" then
			return id
		end
	end
	return Config.Loners.Id
end

-- true, если игрок состоит в настоящем районе (не одиночка).
function Crews.IsInCrew(player: Player): boolean
	return Crews.GetCrewId(player) ~= Config.Loners.Id
end

function Crews.SetCrew(player: Player, id: string)
	local team = teamsById[id]
	if team then
		player.Team = team
	end
end

function Crews.GetMembers(id: string): { Player }
	local members = {}
	for _, player in Players:GetPlayers() do
		if Crews.GetCrewId(player) == id then
			table.insert(members, player)
		end
	end
	return members
end

-- Можно ли этим двоим драться (свои своих не бьют, одиночки бьют всех).
function Crews.AreEnemies(a: Player, b: Player): boolean
	if a == b then
		return false
	end
	local crewA = Crews.GetCrewId(a)
	if crewA == Config.Loners.Id then
		return true
	end
	return crewA ~= Crews.GetCrewId(b)
end

-- Стоит ли игрок в безопасной зоне своего штаба.
function Crews.IsInOwnSafeZone(player: Player): boolean
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not root or not root:IsA("BasePart") then
		return false
	end
	local crew = Config.GetCrew(Crews.GetCrewId(player))
	if not crew then
		return false
	end
	local offset = root.Position - crew.Base
	local flat = Vector3.new(offset.X, 0, offset.Z)
	return flat.Magnitude <= Config.Combat.SafeRadius
end

return Crews
