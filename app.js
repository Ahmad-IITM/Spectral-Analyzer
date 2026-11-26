/* app.js — Bench controller and Plotly trace rendering */

document.addEventListener("DOMContentLoaded", () => {
    const els = {
        signalType: document.getElementById("signal-type"),
        windowType: document.getElementById("window-type"),
        compareWindow: document.getElementById("compare-window"),
        freqSlider: document.getElementById("freq-slider"),
        freqInput: document.getElementById("freq-input"),
        durationSlider: document.getElementById("duration-slider"),
        durationInput: document.getElementById("duration-input"),
        fsSelect: document.getElementById("fs-select"),
        zeropadSelect: document.getElementById("zeropad-select"),
        scaleSelect: document.getElementById("scale-select"),
        metricN: document.getElementById("metric-n"),
        metricCycles: document.getElementById("metric-cycles"),
        metricStatus: document.getElementById("metric-status"),
        metricPsll: document.getElementById("metric-psll"),
        metricLeakage: document.getElementById("metric-leakage")
    };

    const PLOT_FONT = { family: "JetBrains Mono, monospace", size: 11, color: "#474C52" };
    const PLOT_CONFIG = { responsive: true, displaylogo: false };

    function bindPair(slider, input) {
        slider.addEventListener("input", () => {
            input.value = slider.value;
            render();
        });
        input.addEventListener("input", () => {
            const v = parseFloat(input.value);
            if (!isNaN(v)) {
                slider.value = Math.min(Math.max(v, parseFloat(slider.min)), parseFloat(slider.max));
                render();
            }
        });
    }

    bindPair(els.freqSlider, els.freqInput);
    bindPair(els.durationSlider, els.durationInput);

    [els.signalType, els.windowType, els.compareWindow, els.fsSelect, els.zeropadSelect, els.scaleSelect]
        .forEach(el => el.addEventListener("change", render));

    const setups = {
        coherent: { signal: "sine", window: "rectangular", compare: "none", freq: 50, duration: 0.20, fs: 1000, zp: 1 },
        leakage:  { signal: "sine", window: "hann", compare: "rectangular", freq: 50, duration: 0.21, fs: 1000, zp: 1 },
        twotone:  { signal: "two_tone", window: "blackman", compare: "rectangular", freq: 50, duration: 0.21, fs: 1000, zp: 2 },
        zeropad:  { signal: "sine", window: "rectangular", compare: "hann", freq: 50, duration: 0.15, fs: 1000, zp: 8 }
    };

    document.querySelectorAll(".setup-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const s = setups[btn.dataset.preset];
            if (!s) return;
            els.signalType.value = s.signal;
            els.windowType.value = s.window;
            els.compareWindow.value = s.compare;
            els.freqSlider.value = els.freqInput.value = s.freq;
            els.durationSlider.value = els.durationInput.value = s.duration;
            els.fsSelect.value = s.fs;
            els.zeropadSelect.value = s.zp;
            render();
        });
    });

    function render() {
        const signalType = els.signalType.value;
        const windowType = els.windowType.value;
        const compareWindow = els.compareWindow.value;
        const f0 = Math.max(1, parseFloat(els.freqInput.value) || 50);
        const duration = Math.max(0.02, Math.min(2.0, parseFloat(els.durationInput.value) || 0.21));
        const fs = parseInt(els.fsSelect.value, 10);
        const zp = parseInt(els.zeropadSelect.value, 10);
        const scale = els.scaleSelect.value;

        const N = Math.max(16, Math.round(fs * duration));
        const actualT = N / fs;
        const { t, x } = DSP.generateSignal(signalType, N, fs, f0);

        const ch1 = DSP.computeSpectrum(x, windowType, fs, zp);
        const ch2 = (compareWindow !== "none" && compareWindow !== windowType)
            ? DSP.computeSpectrum(x, compareWindow, fs, zp)
            : null;

        const cycles = f0 * actualT;
        const isCoherent = Math.abs(cycles - Math.round(cycles)) < 1e-5;

        els.metricN.textContent = `${N} / ${ch1.nFFT}`;
        els.metricCycles.textContent = cycles.toFixed(3);
        els.metricPsll.textContent = ch1.spec.psll;
        els.metricLeakage.textContent = `${ch1.leakedPowerRatio.toFixed(2)}%`;

        els.metricStatus.textContent = isCoherent ? "COHERENT LOCK" : "NON-COHERENT";
        els.metricStatus.className = `readout-status ${isCoherent ? "is-coherent" : "is-leakage"}`;

        const timeTraces = [
            {
                x: Array.from(t), y: Array.from(x),
                name: "Raw Input", type: "scatter", mode: "lines",
                line: { color: "#A1A79E", width: 1.2, dash: "dot" }
            },
            {
                x: Array.from(t), y: Array.from(ch1.w),
                name: `${ch1.spec.name} Envelope`, type: "scatter", mode: "lines",
                line: { color: "#111315", width: 1.3, dash: "dash" }
            },
            {
                x: Array.from(t), y: Array.from(ch1.y),
                name: `CH1 Windowed`, type: "scatter", mode: "lines",
                line: { color: "#C83E2B", width: 1.8 }
            }
        ];

        const baseLayout = {
            paper_bgcolor: "#FFFFFF",
            plot_bgcolor: "#FFFFFF",
            font: PLOT_FONT,
            margin: { t: 16, r: 20, b: 44, l: 58 },
            legend: { orientation: "h", x: 0, y: 1.12, font: { size: 11 } },
            hovermode: "x unified"
        };

        Plotly.react("time-plot", timeTraces, {
            ...baseLayout,
            xaxis: { title: "Time (s)", gridcolor: "#ECEEE9", zerolinecolor: "#C5C9C1" },
            yaxis: { title: "Amplitude", gridcolor: "#ECEEE9", zerolinecolor: "#C5C9C1" }
        }, PLOT_CONFIG);

        const freqTraces = [
            {
                x: Array.from(ch1.freqs),
                y: Array.from(scale === "db" ? ch1.magDb : ch1.magLinear),
                name: `CH1 ${ch1.spec.name}`,
                type: "scatter", mode: "lines",
                line: { color: "#C83E2B", width: 1.9 }
            }
        ];

        if (ch2) {
            freqTraces.push({
                x: Array.from(ch2.freqs),
                y: Array.from(scale === "db" ? ch2.magDb : ch2.magLinear),
                name: `CH2 ${ch2.spec.name}`,
                type: "scatter", mode: "lines",
                line: { color: "#165B8C", width: 1.6, dash: "dash" }
            });
        }

        Plotly.react("freq-plot", freqTraces, {
            ...baseLayout,
            xaxis: { title: "Frequency (Hz)", gridcolor: "#ECEEE9", zerolinecolor: "#C5C9C1" },
            yaxis: {
                title: scale === "db" ? "Magnitude (dB)" : "Magnitude (Linear)",
                range: scale === "db" ? [-110, 6] : undefined,
                gridcolor: "#ECEEE9",
                zerolinecolor: "#C5C9C1"
            }
        }, PLOT_CONFIG);
    }

    render();
});
