use std::env;
use std::fs;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use anyhow::{Context, Result, bail};
use serde::Deserialize;
use serde_json::{Value, json};

use crate::{rofi, waybar::WaybarOutput};

const DEFAULT_TTL: u64 = 1500;
const TIMEOUT: &str = "6";
const CONFIG_REL: &str = "dotctl/weather.toml";
const CACHE_REL: &str = "waybar-weather.json";

const I_SUN: &str = "\u{f185}";
const I_PART: &str = "\u{eef0}";
const I_CLOUD: &str = "\u{f0c2}";
const I_FOG: &str = "\u{ef29}";
const I_RAIN: &str = "\u{ef1c}";
const I_SHOWER: &str = "\u{ef1d}";
const I_SNOW: &str = "\u{f2dc}";
const I_THUN: &str = "\u{ef2c}";
const I_DRIZ: &str = "\u{f043}";

const FORECAST_THEME: &str = r#"
    window { width: 780px; border-radius: 16px; border: 2px; border-color: #89b4fa55; background-color: #181825e6; }
    mainbox { padding: 14px; spacing: 10px; }
    listview { lines: 8; columns: 1; spacing: 4px; }
    element { padding: 8px 14px; border-radius: 10px; }
    element normal.normal { background-color: transparent; text-color: #cdd6f4; }
    element alternate.normal { background-color: transparent; text-color: #cdd6f4; }
    element selected.normal { background-color: #313244cc; text-color: #cdd6f4; border: 1px; border-color: #89b4fa66; }
    element-text { font: "JetBrainsMono Nerd Font 12"; }
"#;

#[derive(Debug, Clone, Deserialize)]
struct WeatherConfig {
    latitude: f64,
    longitude: f64,
    place: String,
    timezone: String,
    #[serde(default = "default_ttl")]
    ttl_seconds: u64,
}

fn default_ttl() -> u64 {
    DEFAULT_TTL
}

impl WeatherConfig {
    fn parse(text: &str) -> Result<Self> {
        let config: Self = toml::from_str(text).context("parse weather config")?;
        config.validate()?;
        Ok(config)
    }

    fn load() -> Result<Self> {
        let path = config_path()?;
        let text = fs::read_to_string(&path).with_context(|| {
            format!(
                "read {} (copy etc/.config/dotctl/weather.toml or edit the deployed file)",
                path.display()
            )
        })?;
        Self::parse(&text).with_context(|| format!("invalid {}", path.display()))
    }

    fn validate(&self) -> Result<()> {
        if !self.latitude.is_finite() || !(-90.0..=90.0).contains(&self.latitude) {
            bail!("latitude must be between -90 and 90");
        }
        if !self.longitude.is_finite() || !(-180.0..=180.0).contains(&self.longitude) {
            bail!("longitude must be between -180 and 180");
        }
        if self.place.trim().is_empty() {
            bail!("place must not be empty");
        }
        if self.timezone.trim().is_empty() {
            bail!("timezone must not be empty");
        }
        if self.ttl_seconds == 0 {
            bail!("ttl_seconds must be at least 1");
        }
        Ok(())
    }

    fn url(&self) -> String {
        format!(
            "https://api.open-meteo.com/v1/forecast?latitude={}&longitude={}&timezone={}&forecast_days=7&current=temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,wind_speed_10m_max",
            self.latitude,
            self.longitude,
            percent_encode(&self.timezone),
        )
    }

    fn cache_location(&self) -> Value {
        json!({
            "latitude": self.latitude,
            "longitude": self.longitude,
            "timezone": self.timezone,
        })
    }
}

fn percent_encode(value: &str) -> String {
    use std::fmt::Write;

    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(char::from(byte));
            }
            _ => {
                let _ = write!(out, "%{byte:02X}");
            }
        }
    }
    out
}

#[derive(Debug, Deserialize)]
struct Weather {
    current: Current,
    #[serde(default)]
    daily: Option<Daily>,
}

#[derive(Debug, Deserialize)]
struct Current {
    temperature_2m: f64,
    weather_code: u16,
    apparent_temperature: f64,
    relative_humidity_2m: f64,
    wind_speed_10m: f64,
}

#[derive(Debug, Default, Deserialize)]
struct Daily {
    #[serde(default)]
    time: Vec<String>,
    #[serde(default)]
    weather_code: Vec<u16>,
    #[serde(default)]
    temperature_2m_max: Vec<f64>,
    #[serde(default)]
    temperature_2m_min: Vec<f64>,
    #[serde(default)]
    precipitation_probability_max: Vec<Option<f64>>,
    #[serde(default)]
    wind_speed_10m_max: Vec<Option<f64>>,
    #[serde(default)]
    sunrise: Vec<String>,
    #[serde(default)]
    sunset: Vec<String>,
}

pub fn status() -> Result<()> {
    let config = match WeatherConfig::load() {
        Ok(config) => config,
        Err(err) => {
            eprintln!("dotctl: weather config: {err:#}");
            print_unavailable("天气配置缺失或无效")?;
            return Ok(());
        }
    };
    let cache = cache_path()?;

    if let Some(value) = read_cache(&cache)
        && cache_location_matches(&value, &config)
    {
        if cache_fresh(&value, &config) {
            if emit_current(&value, &config)? {
                return Ok(());
            }
        } else {
            spawn_refresh();
            if emit_current(&value, &config)? {
                return Ok(());
            }
        }
    }

    if let Err(err) = refresh_once(&config) {
        eprintln!("dotctl: weather refresh failed: {err:#}");
    }

    if let Some(value) = read_cache(&cache)
        && cache_location_matches(&value, &config)
        && emit_current(&value, &config)?
    {
        return Ok(());
    }

    print_unavailable(&format!("{}: 无法获取数据", config.place))
}

pub fn refresh() -> Result<()> {
    let config = WeatherConfig::load()?;
    refresh_once(&config)
}

pub fn refresh_with_retries() -> Result<()> {
    let config = WeatherConfig::load()?;
    let mut last = None;
    for attempt in 0..3 {
        match refresh_once(&config) {
            Ok(()) => return Ok(()),
            Err(err) => {
                if attempt < 2 {
                    eprintln!(
                        "dotctl: weather refresh failed (attempt {}): {err:#}; retrying",
                        attempt + 1
                    );
                    thread::sleep(Duration::from_secs(2));
                }
                last = Some(err);
            }
        }
    }
    Err(last.expect("at least one refresh attempt"))
}

fn refresh_once(config: &WeatherConfig) -> Result<()> {
    let url = config.url();
    let output = Command::new("curl")
        .args(["-sf", "--max-time", TIMEOUT, &url])
        .output()
        .context("run curl")?;
    if !output.status.success() {
        bail!("curl failed with {}", output.status);
    }
    if output.stdout.is_empty() {
        bail!("weather API returned an empty body");
    }

    let mut value: Value =
        serde_json::from_slice(&output.stdout).context("parse weather API response")?;
    value["ts"] = json!(now());
    value["_dotctl"] = config.cache_location();

    let cache = cache_path()?;
    if let Some(parent) = cache.parent() {
        fs::create_dir_all(parent).with_context(|| format!("create {}", parent.display()))?;
    }
    let tmp = cache.with_extension(format!("json.{}.tmp", std::process::id()));
    fs::write(&tmp, serde_json::to_vec(&value)?)
        .with_context(|| format!("write {}", tmp.display()))?;
    fs::rename(&tmp, &cache).with_context(|| format!("replace {}", cache.display()))?;
    Ok(())
}

pub fn forecast() -> Result<()> {
    if rofi::close_if_open() {
        return Ok(());
    }

    let config = match WeatherConfig::load() {
        Ok(config) => config,
        Err(err) => {
            eprintln!("dotctl: weather config: {err:#}");
            return no_data("天气配置缺失或无效");
        }
    };
    let cache = cache_path()?;
    let mut value = read_cache(&cache);

    let needs_refresh = value
        .as_ref()
        .map(|value| !cache_fresh(value, &config) || value.pointer("/daily/time").is_none())
        .unwrap_or(true);
    if needs_refresh {
        let _ = refresh_once(&config);
        value = read_cache(&cache).filter(|value| cache_location_matches(value, &config));
    }

    let Some(value) = value else {
        return no_data(&format!("{}: 无法获取数据", config.place));
    };
    let weather: Weather = match serde_json::from_value(value) {
        Ok(weather) => weather,
        Err(_) => return no_data(&format!("{}: 无法获取数据", config.place)),
    };
    let Some(daily) = weather.daily else {
        return no_data(&format!("{}: 无法获取数据", config.place));
    };
    if daily.time.is_empty() {
        return no_data(&format!("{}: 无法获取数据", config.place));
    }

    let rows = render_rows(&weather.current, &daily, &config.place);
    let args = vec![
        "-dmenu".to_owned(),
        "-markup-rows".to_owned(),
        "-p".to_owned(),
        " 天气".to_owned(),
        "-theme-str".to_owned(),
        FORECAST_THEME.to_owned(),
    ];
    rofi::run_with_input(&args, rows.as_bytes())?;
    Ok(())
}

fn print_unavailable(message: &str) -> Result<()> {
    println!(
        "{}",
        serde_json::to_string(&json!({
            "text": "",
            "tooltip": message,
        }))?
    );
    Ok(())
}

fn no_data(message: &str) -> Result<()> {
    let args = vec![
        "-dmenu".to_owned(),
        "-p".to_owned(),
        " 天气".to_owned(),
        "-mesg".to_owned(),
        message.to_owned(),
    ];
    rofi::run_with_input(&args, b"")?;
    Ok(())
}

fn emit_current(value: &Value, config: &WeatherConfig) -> Result<bool> {
    let weather: Weather = match serde_json::from_value(value.clone()) {
        Ok(weather) => weather,
        Err(_) => return Ok(false),
    };
    let current = &weather.current;
    let (icon, desc) = wmo(current.weather_code);
    let temp = fmt_num(current.temperature_2m);

    let output = WaybarOutput::new(
        format!(" {icon}  {temp}°C"),
        format!("wmo{}", current.weather_code),
    )
    .with_tooltip(format!(
        "{}\n{desc}  {temp}°C (体感 {}°C)\n湿度 {}%",
        config.place,
        fmt_num(current.apparent_temperature),
        fmt_num(current.relative_humidity_2m)
    ));
    output.print();
    Ok(true)
}

fn render_rows(current: &Current, daily: &Daily, place: &str) -> String {
    let (cur_icon, cur_desc) = wmo(current.weather_code);
    let today = local_today();
    let place = escape_markup(place);
    let mut lines = Vec::with_capacity(daily.time.len() + 1);

    lines.push(format!(
        "<span foreground=\"#cba6f7\" weight=\"bold\">{place}</span>  {cur_icon} {cur_desc} <span foreground=\"#f9e2af\">{}°C</span>  <span foreground=\"#9399b2\">体感 {}° 湿度 {}% 风 {}km/h</span>",
        fmt_num(current.temperature_2m),
        fmt_num(current.apparent_temperature),
        fmt_num(current.relative_humidity_2m),
        fmt_num(current.wind_speed_10m),
    ));

    for (index, date) in daily.time.iter().enumerate() {
        let Some(code) = daily.weather_code.get(index).copied() else {
            continue;
        };
        let Some(tmax) = daily.temperature_2m_max.get(index).copied() else {
            continue;
        };
        let Some(tmin) = daily.temperature_2m_min.get(index).copied() else {
            continue;
        };

        let (icon, desc) = wmo_forecast(code);
        let (label, color) = if date == &today {
            ("今天".to_owned(), "#89b4fa")
        } else if index == 1 {
            ("明天".to_owned(), "#a6e3a1")
        } else {
            (weekday_label(date), "#cdd6f4")
        };

        let md = month_day(date);
        let pop = daily
            .precipitation_probability_max
            .get(index)
            .copied()
            .flatten();
        let wind = daily
            .wind_speed_10m_max
            .get(index)
            .copied()
            .flatten()
            .unwrap_or(0.0);
        let sunrise = time_part(daily.sunrise.get(index).map(String::as_str));
        let sunset = time_part(daily.sunset.get(index).map(String::as_str));

        lines.push(format!(
            "<span foreground=\"{color}\" weight=\"bold\">{label} {md}</span>  {icon}  <span foreground=\"#f9e2af\">{tmax_w}°</span> / <span foreground=\"#89b4fa\">{tmin_w}°</span>  <span foreground=\"#94e2d5\">{pop_w}%</span>  <span foreground=\"#9399b2\">\u{f059d} {wind_w} km/h  {sunrise}-{sunset}</span>  <span foreground=\"#a6adc8\">{desc}</span>",
            tmax_w = width_round(tmax),
            tmin_w = width_round(tmin),
            pop_w = match pop {
                Some(value) => width_round(value),
                None => "  -".to_owned(),
            },
            wind_w = width_round(wind),
        ));
    }

    lines.join("\n")
}

fn escape_markup(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn width_round(value: f64) -> String {
    format!("{:>3}", value.round() as i64)
}

fn fmt_num(value: f64) -> String {
    format!("{value}")
}

fn wmo(code: u16) -> (&'static str, &'static str) {
    match code {
        0 => (I_SUN, "晴"),
        1 => (I_PART, "晴间多云"),
        2 => (I_PART, "多云"),
        3 => (I_CLOUD, "阴"),
        45 | 48 => (I_FOG, "雾"),
        51 | 53 | 55 | 56 | 57 => (I_DRIZ, "毛毛雨"),
        61 | 63 | 65 | 66 | 67 => (I_RAIN, "雨"),
        71 | 73 | 75 | 77 => (I_SNOW, "雪"),
        80..=82 => (I_SHOWER, "阵雨"),
        85 | 86 => (I_SNOW, "阵雪"),
        95 | 96 | 99 => (I_THUN, "雷阵雨"),
        _ => (I_CLOUD, "未知"),
    }
}

fn wmo_forecast(code: u16) -> (&'static str, &'static str) {
    match code {
        51 | 53 | 55 => (I_DRIZ, "毛毛雨"),
        56 | 57 => (I_DRIZ, "冻雨"),
        66 | 67 => (I_RAIN, "冻雨"),
        other => wmo(other),
    }
}

pub fn config_path() -> Result<PathBuf> {
    if let Some(dir) = env::var_os("XDG_CONFIG_HOME").filter(|dir| !dir.is_empty()) {
        return Ok(PathBuf::from(dir).join(CONFIG_REL));
    }
    let home = env::var_os("HOME").context("HOME is not set")?;
    Ok(PathBuf::from(home).join(".config").join(CONFIG_REL))
}

fn cache_path() -> Result<PathBuf> {
    if let Some(dir) = env::var_os("XDG_CACHE_HOME").filter(|dir| !dir.is_empty()) {
        return Ok(PathBuf::from(dir).join(CACHE_REL));
    }
    let home = env::var_os("HOME").context("HOME is not set")?;
    Ok(PathBuf::from(home).join(".cache").join(CACHE_REL))
}

fn read_cache(path: &std::path::Path) -> Option<Value> {
    let data = fs::read(path).ok()?;
    serde_json::from_slice(&data).ok()
}

fn cache_fresh(value: &Value, config: &WeatherConfig) -> bool {
    let Some(ts) = value.get("ts").and_then(Value::as_u64) else {
        return false;
    };
    now().saturating_sub(ts) < config.ttl_seconds && cache_location_matches(value, config)
}

fn cache_location_matches(value: &Value, config: &WeatherConfig) -> bool {
    let Some(meta) = value.get("_dotctl") else {
        return false;
    };
    meta.get("latitude").and_then(Value::as_f64) == Some(config.latitude)
        && meta.get("longitude").and_then(Value::as_f64) == Some(config.longitude)
        && meta.get("timezone").and_then(Value::as_str) == Some(config.timezone.as_str())
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

fn spawn_refresh() {
    let Ok(exe) = env::current_exe() else {
        return;
    };
    let _ = Command::new(exe)
        .args(["weather", "--refresh", "--retry"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .spawn();
}

fn local_today() -> String {
    // SAFETY: localtime_r writes into the supplied `tm` and does not retain the
    // pointer. `time` and the pointer are valid for the duration of the call.
    unsafe {
        let now = libc::time(std::ptr::null_mut());
        let mut tm: libc::tm = std::mem::zeroed();
        if libc::localtime_r(&now, &mut tm).is_null() {
            return String::new();
        }
        format!(
            "{:04}-{:02}-{:02}",
            tm.tm_year + 1900,
            tm.tm_mon + 1,
            tm.tm_mday
        )
    }
}

fn month_day(date: &str) -> String {
    let mut parts = date.split('-');
    let (Some(_year), Some(month), Some(day)) = (parts.next(), parts.next(), parts.next()) else {
        return date.to_owned();
    };
    format!("{month}/{day}")
}

fn weekday_label(date: &str) -> String {
    let mut parts = date.split('-');
    let (Some(year), Some(month), Some(day)) = (parts.next(), parts.next(), parts.next()) else {
        return "?　".to_owned();
    };
    let (Ok(year), Ok(month), Ok(day)) = (
        year.parse::<i64>(),
        month.parse::<i64>(),
        day.parse::<i64>(),
    ) else {
        return "?　".to_owned();
    };
    let weekday = (days_from_civil(year, month, day) + 3).rem_euclid(7) + 1;
    match weekday {
        1 => "一　",
        2 => "二　",
        3 => "三　",
        4 => "四　",
        5 => "五　",
        6 => "六　",
        7 => "日　",
        _ => "?　",
    }
    .to_owned()
}

fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = year - i64::from(month <= 2);
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = year - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn time_part(value: Option<&str>) -> String {
    value
        .and_then(|value| value.split_once('T').map(|(_, time)| time))
        .unwrap_or("-")
        .to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config() -> WeatherConfig {
        WeatherConfig::parse(
            r#"
latitude = 35.775
longitude = 120.030
place = "中国海洋大学西海岸校区"
timezone = "Asia/Shanghai"
"#,
        )
        .unwrap()
    }

    #[test]
    fn config_parses_defaults_and_builds_encoded_url() {
        let config = config();
        assert_eq!(config.ttl_seconds, DEFAULT_TTL);
        let url = config.url();
        assert!(url.contains("latitude=35.775"));
        assert!(url.contains("longitude=120.03"));
        assert!(url.contains("timezone=Asia%2FShanghai"));
    }

    #[test]
    fn config_encodes_other_timezones_and_rejects_invalid_values() {
        let mut config = config();
        config.timezone = "America/Argentina/Buenos_Aires".to_owned();
        assert!(
            config
                .url()
                .contains("timezone=America%2FArgentina%2FBuenos_Aires")
        );

        let mut bad = config.clone();
        bad.latitude = 91.0;
        assert!(bad.validate().is_err());
        bad = config.clone();
        bad.longitude = -181.0;
        assert!(bad.validate().is_err());
        bad = config.clone();
        bad.place = "  ".to_owned();
        assert!(bad.validate().is_err());
        bad = config.clone();
        bad.ttl_seconds = 0;
        assert!(bad.validate().is_err());
        assert!(WeatherConfig::parse("latitude = 1\n").is_err());
    }

    #[test]
    fn cache_fresh_requires_matching_location() {
        let config = config();
        let value = json!({"ts": now(), "_dotctl": config.cache_location()});
        assert!(cache_fresh(&value, &config));

        let mut other = config.clone();
        other.longitude = 120.0;
        assert!(!cache_fresh(&value, &other));

        let legacy = json!({"ts": now()});
        assert!(!cache_fresh(&legacy, &config));
    }

    #[test]
    fn place_is_escaped_for_rofi_markup() {
        assert_eq!(escape_markup("A&B <C>"), "A&amp;B &lt;C&gt;");
    }

    #[test]
    fn repo_weather_template_is_valid() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../etc/.config/dotctl/weather.toml");
        let text = fs::read_to_string(&path)
            .unwrap_or_else(|err| panic!("read {}: {err}", path.display()));
        let config = WeatherConfig::parse(&text)
            .unwrap_or_else(|err| panic!("parse {}: {err:#}", path.display()));
        assert_eq!(config.ttl_seconds, 1500);
        assert!(config.latitude >= -90.0 && config.latitude <= 90.0);
        assert!(config.longitude >= -180.0 && config.longitude <= 180.0);
        assert!(!config.place.is_empty());
        assert!(!config.timezone.is_empty());
    }

    #[test]
    fn weekday_matches_iso() {
        assert_eq!(weekday_label("2026-11-28"), "六　");
        assert_eq!(weekday_label("2026-11-29"), "日　");
        assert_eq!(weekday_label("2026-11-30"), "一　");
    }

    #[test]
    fn month_day_keeps_leading_zero() {
        assert_eq!(month_day("2026-01-02"), "01/02");
    }

    #[test]
    fn forecast_widths_are_three_columns() {
        assert_eq!(width_round(5.4), "  5");
        assert_eq!(width_round(15.6), " 16");
        assert_eq!(width_round(-2.2), " -2");
    }
    #[test]
    fn forecast_renders_header_and_seven_days() {
        let current = Current {
            temperature_2m: 5.4,
            weather_code: 0,
            apparent_temperature: 0.4,
            relative_humidity_2m: 54.0,
            wind_speed_10m: 17.0,
        };
        let mut dates = vec![local_today()];
        dates.extend((1..7).map(|day| format!("2026-12-{day:02}")));
        let daily = Daily {
            time: dates,
            weather_code: vec![0, 2, 61, 71, 80, 95, 3],
            temperature_2m_max: vec![8.0, 9.4, 7.6, 1.0, 6.2, 5.0, 4.4],
            temperature_2m_min: vec![-1.0, 0.2, 2.6, -3.4, 1.0, 0.0, -0.6],
            precipitation_probability_max: vec![
                Some(0.0),
                None,
                Some(80.0),
                Some(60.0),
                Some(40.0),
                Some(90.0),
                Some(10.0),
            ],
            wind_speed_10m_max: vec![
                Some(12.0),
                Some(18.6),
                Some(22.0),
                Some(15.0),
                Some(10.0),
                Some(30.0),
                Some(9.0),
            ],
            sunrise: vec!["2026-11-28T06:50".to_owned(); 7],
            sunset: vec!["2026-11-28T16:45".to_owned(); 7],
        };

        let rows = render_rows(&current, &daily, "中国海洋大学西海岸校区");
        assert_eq!(rows.lines().count(), 8);
        assert!(rows.contains("中国海洋大学西海岸校区"));
        assert!(rows.contains(&format!("今天 {}", month_day(&local_today()))));
        assert!(rows.contains("明天 "));
        assert!(rows.contains("  -%"));
        assert!(rows.contains("06:50-16:45"));
    }
}
