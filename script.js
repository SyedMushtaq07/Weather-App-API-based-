// =============================================
//   ZEPHYR WEATHER APP — script.js
//   Powered by OpenWeatherMap API
// =============================================

// -----------------------------------------------
// 🔑 STEP 1: PASTE YOUR API KEY BELOW
//    Get a FREE key at: https://openweathermap.org/api
//    Sign up → "API keys" tab → Copy your key
// -----------------------------------------------
const API_KEY = "402eb770ee24b46a23ed87d5a8951b64";

const BASE_URL = "https://api.openweathermap.org/data/2.5";

// -----------------------------------------------
// State
// -----------------------------------------------
let currentUnit = "C";         // 'C' or 'F'
let currentWeatherData = null; // holds raw API data (kelvin)
let currentForecastData = null;

// -----------------------------------------------
// DOM References
// -----------------------------------------------
const cityInput   = document.getElementById("cityInput");
const searchBtn   = document.getElementById("searchBtn");
const geoBtn      = document.getElementById("geoBtn");
const errorMsg    = document.getElementById("errorMsg");
const loader      = document.getElementById("loader");
const mainContent = document.getElementById("mainContent");

// -----------------------------------------------
// Utility: Kelvin → °C or °F
// -----------------------------------------------
function kelvinTo(k, unit) {
  if (unit === "C") return (k - 273.15).toFixed(1) + "°C";
  return ((k - 273.15) * 9 / 5 + 32).toFixed(1) + "°F";
}

// -----------------------------------------------
// Utility: Unix timestamp → HH:MM (local to city)
// -----------------------------------------------
function unixToTime(unix, offset) {
  const utc = unix * 1000 + offset * 1000;
  const date = new Date(utc);
  const h = date.getUTCHours().toString().padStart(2, "0");
  const m = date.getUTCMinutes().toString().padStart(2, "0");
  return `${h}:${m}`;
}

// -----------------------------------------------
// Utility: Day name from Unix
// -----------------------------------------------
function dayName(unix) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return days[new Date(unix * 1000).getDay()];
}

// -----------------------------------------------
// Show / Hide helpers
// -----------------------------------------------
function showLoader() {
  loader.classList.remove("hidden");
  mainContent.classList.add("hidden");
  errorMsg.classList.add("hidden");
}
function hideLoader() {
  loader.classList.add("hidden");
}
function showError(msg) {
  hideLoader();
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}
function showMain() {
  mainContent.classList.remove("hidden");
}

// -----------------------------------------------
// Validate API Key before fetch
// -----------------------------------------------
function isKeySet() {
  return API_KEY && API_KEY !== "402eb770ee24b46a23ed87d5a8951b64" && API_KEY.length > 10;
}

// -----------------------------------------------
// Fetch current weather by city name
// -----------------------------------------------
async function fetchByCity(city) {
  if (!isKeySet()) {
    showError("⚠️ Please add your OpenWeather API key in script.js (see instructions at the top).");
    return;
  }
  showLoader();
  try {
    const res = await fetch(`${BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}`);
    if (!res.ok) {
      if (res.status === 404) throw new Error(`City "${city}" not found. Try another name.`);
      if (res.status === 401) throw new Error("Invalid API key. Check your key in script.js.");
      throw new Error(`Error ${res.status}. Please try again.`);
    }
    const data = await res.json();
    currentWeatherData = data;
    renderCurrent(data);
    await fetchForecast(data.coord.lat, data.coord.lon);
    hideLoader();
    showMain();
  } catch (err) {
    showError("❌ " + err.message);
  }
}

// -----------------------------------------------
// Fetch current weather by coords (geolocation)
// -----------------------------------------------
async function fetchByCoords(lat, lon) {
  if (!isKeySet()) {
    showError("⚠️ Please add your OpenWeather API key in script.js (see instructions at the top).");
    return;
  }
  showLoader();
  try {
    const res = await fetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}`);
    if (!res.ok) {
      if (res.status === 401) throw new Error("Invalid API key. Check your key in script.js.");
      throw new Error(`Error ${res.status}. Please try again.`);
    }
    const data = await res.json();
    currentWeatherData = data;
    renderCurrent(data);
    await fetchForecast(lat, lon);
    hideLoader();
    showMain();
  } catch (err) {
    showError("❌ " + err.message);
  }
}

// -----------------------------------------------
// Fetch 5-day / 3-hour forecast
// -----------------------------------------------
async function fetchForecast(lat, lon) {
  const res = await fetch(`${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}`);
  if (!res.ok) return;
  const data = await res.json();
  currentForecastData = data;
  renderForecast(data);
}

// -----------------------------------------------
// Render current weather
// -----------------------------------------------
function renderCurrent(data) {
  const { name, sys, weather, main, wind, visibility, clouds, timezone } = data;

  document.getElementById("cityName").textContent = `${name}, ${sys.country}`;

  const now = new Date((data.dt + timezone) * 1000);
  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC"
  });
  document.getElementById("countryDate").textContent = dateStr;

  document.getElementById("temperature").textContent = kelvinTo(main.temp, currentUnit);
  document.getElementById("description").textContent = weather[0].description;

  const iconCode = weather[0].icon;
  document.getElementById("weatherIcon").src =
    `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  document.getElementById("weatherIcon").alt = weather[0].description;

  document.getElementById("humidity").textContent  = main.humidity + "%";
  document.getElementById("windSpeed").textContent = (wind.speed * 3.6).toFixed(1) + " km/h";
  document.getElementById("pressure").textContent  = main.pressure + " hPa";
  document.getElementById("visibility").textContent = visibility
    ? (visibility / 1000).toFixed(1) + " km" : "N/A";
  document.getElementById("feelsLike").textContent = kelvinTo(main.feels_like, currentUnit);
  document.getElementById("clouds").textContent    = clouds.all + "%";

  document.getElementById("sunrise").textContent = unixToTime(sys.sunrise, timezone);
  document.getElementById("sunset").textContent  = unixToTime(sys.sunset, timezone);
}

// -----------------------------------------------
// Render 5-day forecast (one entry per day, noon)
// -----------------------------------------------
function renderForecast(data) {
  const grid = document.getElementById("forecastGrid");
  grid.innerHTML = "";

  // Group list by date, pick ~noon entry
  const days = {};
  data.list.forEach(entry => {
    const date = new Date(entry.dt * 1000);
    const dateKey = date.toDateString();
    const hour = date.getUTCHours();
    if (!days[dateKey] || Math.abs(hour - 12) < Math.abs(new Date(days[dateKey].dt * 1000).getUTCHours() - 12)) {
      days[dateKey] = entry;
    }
  });

  const dayEntries = Object.values(days).slice(0, 5);

  dayEntries.forEach(entry => {
    const card = document.createElement("div");
    card.className = "forecast-card";

    const high = kelvinTo(entry.main.temp_max, currentUnit);
    const low  = kelvinTo(entry.main.temp_min, currentUnit);

    card.innerHTML = `
      <div class="forecast-day">${dayName(entry.dt)}</div>
      <img src="https://openweathermap.org/img/wn/${entry.weather[0].icon}@2x.png" 
           alt="${entry.weather[0].description}" />
      <div class="forecast-desc">${entry.weather[0].description}</div>
      <div class="forecast-temps">
        <span class="f-high">${high}</span>
        <span class="f-low">${low}</span>
      </div>
    `;
    grid.appendChild(card);
  });
}

// -----------------------------------------------
// Switch °C / °F
// -----------------------------------------------
function switchUnit(unit) {
  if (currentUnit === unit) return;
  currentUnit = unit;

  document.getElementById("btnC").classList.toggle("active", unit === "C");
  document.getElementById("btnF").classList.toggle("active", unit === "F");

  // Re-render with stored data
  if (currentWeatherData)  renderCurrent(currentWeatherData);
  if (currentForecastData) renderForecast(currentForecastData);
}

// -----------------------------------------------
// Geolocation
// -----------------------------------------------
function getLocation() {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.");
    return;
  }
  geoBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i>';
  navigator.geolocation.getCurrentPosition(
    pos => {
      geoBtn.innerHTML = '<i class="fa fa-location-crosshairs"></i>';
      fetchByCoords(pos.coords.latitude, pos.coords.longitude);
    },
    err => {
      geoBtn.innerHTML = '<i class="fa fa-location-crosshairs"></i>';
      showError("Location access denied. Please search by city name instead.");
    }
  );
}

// -----------------------------------------------
// Event Listeners
// -----------------------------------------------
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city) fetchByCity(city);
  else showError("Please enter a city name.");
});

cityInput.addEventListener("keydown", e => {
  if (e.key === "Enter") searchBtn.click();
});

geoBtn.addEventListener("click", getLocation);

// -----------------------------------------------
// Auto-load: try geolocation on page load
// (falls back silently if user denies)
// -----------------------------------------------
window.addEventListener("load", () => {
  if (isKeySet() && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
      () => {} // silently fail on denied
    );
  }

});
