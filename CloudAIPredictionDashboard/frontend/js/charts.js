/**
 * charts.js
 * ----------
 * Renders the Chart.js analytics on dashboard.html and history.html
 * using data from the backend (/api/dashboard/stats) and the
 * real-time Firestore prediction history.
 *
 * Waits for the "cloudai:auth-ready" event fired by auth.js so we
 * know window.CloudAI / window.CloudAIPrediction are ready and the
 * user is signed in before hitting the API.
 */

function chartColors() {
  const dark = document.body.classList.contains("dark-mode");
  return {
    grid: dark ? "rgba(255,255,255,0.08)" : "rgba(18,20,43,0.06)",
    text: dark ? "#A6ABD1" : "#676C87",
    primary: "#3457FF",
    secondary: "#8A3FFC",
    success: "#17A673",
    danger: "#E5484D",
  };
}

let breakdownChart, trendChart;

function renderBreakdownChart(canvasId, churnCount, retainedCount) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === "undefined") return;
  const c = chartColors();

  if (breakdownChart) breakdownChart.destroy();
  breakdownChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Churn Predicted", "Retained Predicted"],
      datasets: [{
        data: [churnCount, retainedCount],
        backgroundColor: [c.danger, c.success],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { position: "bottom", labels: { color: c.text, font: { family: "Inter" }, boxWidth: 10, padding: 16 } },
      },
    },
  });
}

function renderTrendChart(canvasId, history) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === "undefined") return;
  const c = chartColors();

  // Group predictions by day (last 7 distinct days present in history)
  const byDay = {};
  history.forEach((r) => {
    const day = (r.createdAt || "").slice(0, 10);
    byDay[day] = (byDay[day] || 0) + 1;
  });
  const days = Object.keys(byDay).sort().slice(-7);
  const counts = days.map((d) => byDay[d]);

  if (trendChart) trendChart.destroy();
  trendChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: days.length ? days : ["No data yet"],
      datasets: [{
        label: "Predictions",
        data: counts.length ? counts : [0],
        borderColor: c.primary,
        backgroundColor: "rgba(52,87,255,0.12)",
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointBackgroundColor: c.secondary,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false }, ticks: { color: c.text, font: { family: "JetBrains Mono", size: 10 } } },
        y: { beginAtZero: true, grid: { color: c.grid }, ticks: { color: c.text, precision: 0 } },
      },
      plugins: { legend: { display: false } },
    },
  });
}

async function initDashboardCharts() {
  try {
    const stats = await window.CloudAIPrediction.fetchDashboardStats();
    renderBreakdownChart("breakdownChart", stats.churn_count, stats.retained_count);
  } catch (err) {
    console.warn("Could not load chart stats:", err.message);
  }

  window.CloudAIPrediction.listenPredictionsRealtime((history) => {
    renderTrendChart("trendChart", history);
  });
}

document.addEventListener("cloudai:auth-ready", (e) => {
  if (!e.detail.user) return;
  if (document.getElementById("breakdownChart") || document.getElementById("trendChart")) {
    initDashboardCharts();
  }
});
