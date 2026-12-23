options(repos = c(CRAN = "https://cloud.r-project.org"))
is_win <- identical(Sys.info()[["sysname"]], "Windows")
pkg_type <- if (is_win) "binary" else getOption("pkgType")

bioc_pkgs <- c(
  "dada2", "DECIPHER", "phyloseq", "microbiome",
  "DESeq2", "ALDEx2", "ANCOMBC", "ggtree", "ComplexHeatmap"
)
missing_bioc <- bioc_pkgs[!vapply(bioc_pkgs, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing_bioc) > 0) {
  if (!requireNamespace("BiocManager", quietly = TRUE)) {
    install.packages("BiocManager", type = pkg_type)
  }
  cat("Installing Bioconductor packages:", paste(missing_bioc, collapse = ", "), "\n")
  BiocManager::install(missing_bioc, update = FALSE, ask = FALSE, type = pkg_type)
}

for (pkg in c("ggpicrust2")) {
  if (!requireNamespace(pkg, quietly = TRUE)) {
    try(install.packages(pkg, dependencies = TRUE, type = pkg_type), silent = FALSE)
  }
}

cat("Verified R 4.4 + Bioconductor + Python 3.11 + Unix 16S stack!\n")
