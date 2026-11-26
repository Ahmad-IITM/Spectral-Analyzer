/* dsp.js — Client-side signal generator, window functions, and Bluestein exact-N FFT */

const DSP = (() => {
    const WINDOW_SPECS = {
        rectangular: { name: "Rectangular", psll: "-13.3 dB", mainLobeBins: 1 },
        hann:        { name: "Hann",        psll: "-31.5 dB", mainLobeBins: 2 },
        hamming:     { name: "Hamming",     psll: "-43.2 dB", mainLobeBins: 2 },
        blackman:    { name: "Blackman",    psll: "-58.1 dB", mainLobeBins: 3 },
        flattop:     { name: "Flat-Top",    psll: "-93.0 dB", mainLobeBins: 5 }
    };

    function getWindow(type, N) {
        const w = new Float64Array(N);
        if (type === "rectangular") {
            w.fill(1.0);
            return w;
        }
        for (let n = 0; n < N; n++) {
            const p = (2 * Math.PI * n) / N;
            switch (type) {
                case "hann":
                    w[n] = 0.5 * (1 - Math.cos(p));
                    break;
                case "hamming":
                    w[n] = 0.54 - 0.46 * Math.cos(p);
                    break;
                case "blackman":
                    w[n] = 0.42 - 0.5 * Math.cos(p) + 0.08 * Math.cos(2 * p);
                    break;
                case "flattop":
                    w[n] = 0.21557895
                         - 0.41663158 * Math.cos(p)
                         + 0.277263158 * Math.cos(2 * p)
                         - 0.083578947 * Math.cos(3 * p)
                         + 0.006947368 * Math.cos(4 * p);
                    break;
                default:
                    w[n] = 1.0;
            }
        }
        return w;
    }

    function generateSignal(type, N, fs, f0) {
        const t = new Float64Array(N);
        const x = new Float64Array(N);
        for (let n = 0; n < N; n++) {
            const tn = n / fs;
            t[n] = tn;
            if (type === "two_tone") {
                x[n] = Math.sin(2 * Math.PI * f0 * tn) + 0.025 * Math.sin(2 * Math.PI * (f0 + 18) * tn);
            } else if (type === "square") {
                x[n] = Math.sin(2 * Math.PI * f0 * tn) >= 0 ? 1.0 : -1.0;
            } else if (type === "multi_tone") {
                x[n] = Math.sin(2 * Math.PI * f0 * tn)
                     + 0.4 * Math.sin(2 * Math.PI * (f0 * 1.5) * tn)
                     + 0.15 * Math.sin(2 * Math.PI * (f0 * 2.2) * tn);
            } else {
                x[n] = Math.sin(2 * Math.PI * f0 * tn);
            }
        }
        return { t, x };
    }

    function fftRadix2(re, im, inverse = false) {
        const n = re.length;
        for (let i = 1, j = 0; i < n; i++) {
            let bit = n >> 1;
            for (; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) {
                [re[i], re[j]] = [re[j], re[i]];
                [im[i], im[j]] = [im[j], im[i]];
            }
        }

        const sign = inverse ? 1 : -1;
        for (let len = 2; len <= n; len <<= 1) {
            const half = len >> 1;
            const angle = (sign * 2 * Math.PI) / len;
            const wLenRe = Math.cos(angle);
            const wLenIm = Math.sin(angle);

            for (let i = 0; i < n; i += len) {
                let wRe = 1.0, wIm = 0.0;
                for (let j = 0; j < half; j++) {
                    const uRe = re[i + j], uIm = im[i + j];
                    const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
                    const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;

                    re[i + j] = uRe + vRe;
                    im[i + j] = uIm + vIm;
                    re[i + j + half] = uRe - vRe;
                    im[i + j + half] = uIm - vIm;

                    const nextRe = wRe * wLenRe - wIm * wLenIm;
                    wIm = wRe * wLenIm + wIm * wLenRe;
                    wRe = nextRe;
                }
            }
        }

        if (inverse) {
            for (let i = 0; i < n; i++) {
                re[i] /= n;
                im[i] /= n;
            }
        }
    }

    function fft(inputReal) {
        const n = inputReal.length;
        const re = new Float64Array(n);
        const im = new Float64Array(n);
        re.set(inputReal);

        if ((n & (n - 1)) === 0) {
            fftRadix2(re, im, false);
            return { re, im };
        }

        let m = 1;
        while (m < 2 * n - 1) m <<= 1;

        const cosT = new Float64Array(n);
        const sinT = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            const angle = (Math.PI * ((i * i) % (2 * n))) / n;
            cosT[i] = Math.cos(angle);
            sinT[i] = Math.sin(angle);
        }

        const aRe = new Float64Array(m), aIm = new Float64Array(m);
        for (let i = 0; i < n; i++) {
            aRe[i] = re[i] * cosT[i] + im[i] * sinT[i];
            aIm[i] = -re[i] * sinT[i] + im[i] * cosT[i];
        }

        const bRe = new Float64Array(m), bIm = new Float64Array(m);
        bRe[0] = cosT[0];
        bIm[0] = sinT[0];
        for (let i = 1; i < n; i++) {
            bRe[i] = bRe[m - i] = cosT[i];
            bIm[i] = bIm[m - i] = sinT[i];
        }

        fftRadix2(aRe, aIm, false);
        fftRadix2(bRe, bIm, false);

        for (let i = 0; i < m; i++) {
            const tmpRe = aRe[i] * bRe[i] - aIm[i] * bIm[i];
            const tmpIm = aRe[i] * bIm[i] + aIm[i] * bRe[i];
            aRe[i] = tmpRe;
            aIm[i] = tmpIm;
        }

        fftRadix2(aRe, aIm, true);

        const outRe = new Float64Array(n), outIm = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            outRe[i] = aRe[i] * cosT[i] + aIm[i] * sinT[i];
            outIm[i] = -aRe[i] * sinT[i] + aIm[i] * cosT[i];
        }
        return { re: outRe, im: outIm };
    }

    function computeSpectrum(x, windowType, fs, zeroPadFactor = 1) {
        const N = x.length;
        const w = getWindow(windowType, N);
        const y = new Float64Array(N);

        let cg = 0;
        for (let n = 0; n < N; n++) {
            y[n] = x[n] * w[n];
            cg += w[n];
        }
        cg /= N;

        const nFFT = N * zeroPadFactor;
        const padded = new Float64Array(nFFT);
        padded.set(y);

        const { re, im } = fft(padded);
        const numBins = Math.floor(nFFT / 2) + 1;

        const freqs = new Float64Array(numBins);
        const magLinear = new Float64Array(numBins);
        const magDb = new Float64Array(numBins);
        const scale = (N * cg) / 2;

        for (let k = 0; k < numBins; k++) {
            freqs[k] = (k * fs) / nFFT;
            const raw = Math.hypot(re[k], im[k]);
            const norm = (k === 0 || (nFFT % 2 === 0 && k === numBins - 1)) ? (N * cg) : scale;
            const lin = raw / Math.max(norm, 1e-12);
            magLinear[k] = lin;
            magDb[k] = 20 * Math.log10(Math.max(lin, 1e-6));
        }

        let peakIdx = 0, peakVal = -1, totalPower = 0;
        for (let k = 0; k < numBins; k++) {
            const p = magLinear[k] * magLinear[k];
            totalPower += p;
            if (magLinear[k] > peakVal) {
                peakVal = magLinear[k];
                peakIdx = k;
            }
        }

        const halfLobe = WINDOW_SPECS[windowType].mainLobeBins * zeroPadFactor;
        let mainPower = 0;
        for (let k = Math.max(0, peakIdx - halfLobe); k <= Math.min(numBins - 1, peakIdx + halfLobe); k++) {
            mainPower += magLinear[k] * magLinear[k];
        }

        const leakedPowerRatio = totalPower > 0 ? Math.max(0, (1 - mainPower / totalPower) * 100) : 0;

        return { w, y, nFFT, freqs, magLinear, magDb, leakedPowerRatio, spec: WINDOW_SPECS[windowType] };
    }

    return { WINDOW_SPECS, getWindow, generateSignal, computeSpectrum };
})();
