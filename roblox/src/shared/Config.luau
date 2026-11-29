-- Все настройки игры в одном месте. Меняй числа и названия здесь,
-- остальной код подхватит изменения сам.

local Config = {}

Config.GameName = "УЛИЦА 87"

export type Crew = {
	Id: string,
	Name: string,
	Color: BrickColor,
	Yard: Vector3, -- центр двора района
	Base: Vector3, -- штаб (гаражи) и точка появления
}

-- Районы (команды). Положения — в стадах (studs) на карте.
Config.Crews = {
	{
		Id = "Zavod",
		Name = "Заводские",
		Color = BrickColor.new("Bright red"),
		Yard = Vector3.new(-190, 0, -110),
		Base = Vector3.new(-300, 0, -190),
	},
	{
		Id = "Reka",
		Name = "Речные",
		Color = BrickColor.new("Bright blue"),
		Yard = Vector3.new(190, 0, -110),
		Base = Vector3.new(300, 0, -190),
	},
	{
		Id = "Vokzal",
		Name = "Вокзальные",
		Color = BrickColor.new("Bright yellow"),
		Yard = Vector3.new(0, 0, 200),
		Base = Vector3.new(0, 0, 320),
	},
} :: { Crew }

-- Те, кто ни за какой район. Захватывать территории не могут.
Config.Loners = {
	Id = "Loners",
	Name = "Одиночки",
	Color = BrickColor.new("Medium stone grey"),
	Yard = Vector3.new(140, 0, 130),
	Base = Vector3.new(140, 0, 130), -- остановка автобуса
} :: Crew

export type Zone = {
	Id: string,
	Name: string,
	Center: Vector3,
	Radius: number,
	StartOwner: string?,
}

-- Территории, которые можно захватить.
Config.Zones = {
	{ Id = "YardZavod", Name = "Двор Заводских", Center = Vector3.new(-190, 0, -110), Radius = 38, StartOwner = "Zavod" },
	{ Id = "YardReka", Name = "Двор Речных", Center = Vector3.new(190, 0, -110), Radius = 38, StartOwner = "Reka" },
	{ Id = "YardVokzal", Name = "Двор Вокзальных", Center = Vector3.new(0, 0, 200), Radius = 38, StartOwner = "Vokzal" },
	{ Id = "Market", Name = "Рынок", Center = Vector3.new(0, 0, 0), Radius = 40 },
	{ Id = "DK", Name = "ДК «Октябрь»", Center = Vector3.new(0, 0, -230), Radius = 36 },
} :: { Zone }

-- Ранги по уважению.
Config.Ranks = {
	{ Name = "Скорлупа", Min = 0 },
	{ Name = "Супер", Min = 50 },
	{ Name = "Молодой", Min = 150 },
	{ Name = "Старший", Min = 400 },
	{ Name = "Авторитет", Min = 1000 },
}

Config.Combat = {
	Damage = 12, -- урон одного удара (здоровье = 100)
	Cooldown = 0.55, -- секунд между ударами
	Range = 6.5, -- дальность удара
	Knockback = 38, -- сила отброса
	RespectForKnockout = 10, -- уважение за нокаут
	RespawnTime = 5, -- секунд до возвращения в игру
	SafeRadius = 24, -- радиус безопасной зоны у штаба
	AssistWindow = 10, -- сколько секунд удар «засчитывается» за нокаут
}

Config.Territory = {
	CaptureTime = 15, -- секунд для захвата одним человеком
	DecayPerSecond = 4, -- насколько падает прогресс, если на точке никого
	IncomeInterval = 30, -- раз в сколько секунд территории приносят уважение
	IncomeRespect = 2, -- уважение каждому из района за каждую территорию
	CaptureRespect = 20, -- бонус тем, кто стоял на точке при захвате
}

Config.Data = {
	StoreName = "Ulitsa87_v1",
	AutosaveInterval = 120,
}

Config.CrewSwitchCooldown = 30 -- секунд между сменами района

function Config.GetCrew(id: string?): Crew?
	if id == nil then
		return nil
	end
	if id == Config.Loners.Id then
		return Config.Loners
	end
	for _, crew in Config.Crews do
		if crew.Id == id then
			return crew
		end
	end
	return nil
end

-- Возвращает номер ранга и сам ранг для данного уважения.
function Config.GetRank(respect: number): (number, { Name: string, Min: number })
	local index = 1
	for i, rank in Config.Ranks do
		if respect >= rank.Min then
			index = i
		end
	end
	return index, Config.Ranks[index]
end

return Config
