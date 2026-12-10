import math

ASSUMPTIONS = {
    "peak_sun_hours": 5.0,
    "system_efficiency": 0.75,
    "power_factor": 0.8,
    "inverter_safety_margin": 1.25,
    "battery_depth_of_discharge": 0.8,
    "battery_round_trip_efficiency": 0.9,
    "panel_watts": 550,
    "autonomy_days": {"backup_power": 0.5, "reduce_bills": 0.5, "off_grid": 1.0},
    "solar_coverage": {"backup_power": 0.6, "reduce_bills": 0.8, "off_grid": 1.0},
}

INVERTER_SIZES_VA = [1000, 1500, 2500, 3500, 5000, 7500, 10000, 15000, 20000]


def pick_inverter_size(required_va):
    for size in INVERTER_SIZES_VA:
        if size >= required_va:
            return size
    return math.ceil(required_va / 5000) * 5000


def calculate(appliances, objective):
    """Return an ESTIMATE of system size. A qualified professional must confirm it."""
    a = ASSUMPTIONS
    daily_wh = sum(i["watts"] * i["quantity"] * i["hours_per_day"] for i in appliances)
    peak_w = sum(i["watts"] * i["quantity"] for i in appliances)

    required_va = peak_w / a["power_factor"] * a["inverter_safety_margin"]

    battery_wh = (
        daily_wh
        * a["autonomy_days"][objective]
        / a["battery_depth_of_discharge"]
        / a["battery_round_trip_efficiency"]
    )
    battery_wh = math.ceil(battery_wh / 100) * 100

    target_wh = daily_wh * a["solar_coverage"][objective]
    needed_wp = target_wh / (a["peak_sun_hours"] * a["system_efficiency"])
    panels = max(1, math.ceil(needed_wp / a["panel_watts"]))

    return {
        "daily_energy_wh": round(daily_wh),
        "peak_load_w": round(peak_w),
        "recommended_inverter_va": pick_inverter_size(required_va),
        "recommended_battery_wh": battery_wh,
        "recommended_panels": panels,
        "recommended_array_wp": panels * a["panel_watts"],
    }
