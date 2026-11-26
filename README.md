 Windowing Effects & Spectral Leakage Analyzer

An interactive, client-side Digital Signal Processing (DSP) web application for visualizing **time-domain windowing** and **frequency-domain spectral leakage** in real time.

ghpage:** https://ahmad-iitm.github.io/Spectral-Analyzer/

---

## Project Description

In practical Discrete Fourier Transform (DFT/FFT) analysis, signals can only be observed over a finite capture duration $T$ ($N$ samples). Truncating a signal is mathematically equivalent to multiplying it by a finite-length window function $w[n]$ in the time domain, which convolves the signal's true spectrum with the window's frequency response in the frequency domain.

When the capture window does not contain an exact integer number of signal cycles ($k = f_0 \cdot T \notin \mathbb{Z}$), energy spreads from the true frequency bin into adjacent bins—a phenomenon known as **spectral leakage**.

**SPEC-01** provides an interactive lab-bench interface to explore the core trade-off between **main-lobe width (frequency resolution)** and **side-lobe suppression (dynamic range / leakage reduction)** across standard window functions, without requiring any backend server or installation.

---

## Key Features

- **Exact Arbitrary-Length FFT Engine:** Implements Bluestein's algorithm (Chirp-Z Transform) alongside Radix-2 Cooley-Tukey FFT so non-power-of-2 sample counts ($N$) compute exact DFT bins without hidden zero-padding.
- **Input Signal Generators:**
  - Single Sine Wave ($\sin(2\pi f_0 t)$)
  - Two-Tone Masking Demo ($0\text{ dB}$ strong tone + $-32\text{ dB}$ weak tone at $f_0 + 18\text{ Hz}$)
  - Square Wave (odd harmonics)
  - 3-Tone Composite Signal
- **Window Functions & Live Overlay:** Compare any two windows side-by-side (`CH1` vs `CH2` overlay) across **Rectangular**, **Hann**, **Hamming**, **Blackman**, and **Flat-Top** windows with automatic coherent gain normalization.
- **Zero-Padding Control:** Switch between `1x` (exact $N$-point DFT) and `2x`, `4x`, `8x` zero-padding to inspect DTFT interpolation and scalloping loss.
- **Live Telemetry Readouts:** Real-time display of sample count ($N$) / FFT size, cycles captured ($k = f_0 \cdot T$), Coherent Lock vs. Non-Coherent status, theoretical Peak Side-Lobe Level (PSLL), and measured Leaked Power Ratio (%).
- **One-Click Reference Setups:** Instant presets for *Coherent Lock*, *Half-Bin Leakage*, *Two-Tone Masking*, and *8x Zero-Pad*.

---

## Project Structure

```text
Spectral-Analyzer/
├── index.html    # Bench layout, controls, telemetry bar, and Plotly.js CDN
├── style.css     # Responsive Swiss lab-bench styling and design tokens
├── dsp.js        # Pure client-side DSP engine (signals, windows, Bluestein FFT, metrics)
├── app.js        # UI controller, preset bindings, and interactive Plotly rendering
└── README.md     # Project documentation
