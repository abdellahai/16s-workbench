# Microbiome Days 2026 — Cross-Platform 16S Desktop Workbench (Double-Click Edition)

**Organizers:** MedPerOne Laboratory (UM6SS, Casablanca) & American Society for Microbiology (ASM)  
**Zero PowerShell / Zero Terminal Setup:** Everything launches and builds by double-clicking!

## Quick Start (Double-Click Only)
- **Windows:** Double-click `1_BUILD_OFFLINE_USB_WINDOWS.bat` once tonight (with Wi-Fi) -> opens `dist\` with your double-click `.exe` installer for USB sticks. Or double-click `START_WORKBENCH_WINDOWS.bat` to launch directly.
- **macOS:** Double-click `1_BUILD_OFFLINE_USB_MAC.command` once tonight -> opens `dist/` with your double-click `.dmg` installer. Or double-click `START_WORKBENCH_MAC.command` to launch directly.
- **Linux:** Run `1_BUILD_OFFLINE_USB_LINUX.sh` once tonight -> builds double-click `.AppImage` and `.deb` in `dist/`. Or double-click `START_WORKBENCH_LINUX.desktop` to launch directly.
- **Build All 3 OSes Automatically in the Cloud (Zero Local Setup):** Upload this folder to GitHub, open the **Actions** tab, and click **Run workflow** on `Build Cross-Platform Offline Installers` to download ready-to-double-click Windows `.exe`, macOS `.dmg`, and Linux `.AppImage` installers.

## Included Full Stack
- **Native Unix / Bash CLI** (`xterm.js` + `node-pty`) + interactive `R` & `IPython` CLIs + `FastQC`, `fastp`, `Trimmomatic`, `MultiQC`, `vsearch`, `MAFFT`, `FastTree`, `IQ-TREE`, `PICRUSt2`.
- **R 4.4 IDE & Auto-Plot Capture**: `dada2`, `DECIPHER`, `phangorn`, `ape`, `ggtree`, `phyloseq`, `vegan`, `picante`, `microbiome`, `UpSetR`, `DESeq2`, `ALDEx2`, `ANCOMBC`, `ggpicrust2`, `ComplexHeatmap`, `igraph`, `randomForest`, `pROC`, `tidyverse`.
- **Python 3.11 IDE & Auto-Plot Capture**: `numpy`, `pandas`, `scipy`, `scikit-learn`, `statsmodels`, `matplotlib`, `seaborn`, `plotly`, `biopython`, `scikit-bio`, `biom-format`, `networkx`, `umap-learn`, `python-igraph`, `jupyterlab`.
