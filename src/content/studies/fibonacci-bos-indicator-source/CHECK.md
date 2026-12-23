# Independent check, 2026-12-23

- No look-ahead: cutting history right after the signal bar changed none of 106 sampled setups. Entries use the first quote after the bar closes, on the correct Bid or Ask side.
- All 20 trade cells and all 5 zone edges were reproduced.
- MT5 shares 11,456 of the Python copy's 11,457 M1 setups.
- The published zone test leaves out the indicator's 12-bar expiry, its spread limit and costs. Scored with the first two and the correct quote side, the edges are: M1 -0.7 [-2.4, +0.9], M5 -4.5 [-7.5, -1.5], M15 -2.2 [-7.3, +3.2], M30 -6.8 [-14.0, +0.5], H1 -11.0 [-22.1, -0.1] points, not corrected for the number of comparisons. No edge is hidden.
- June to November 2025 quotes were read to build a spread model, and 129 H1 setups from those months were saved. No trade result was computed on them.
- Not rerun: MT5 itself, the compile and the trend tests.
