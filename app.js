/**
 * PhotoTwin - Benzer Fotoğraf Bulucu
 * Checkbox ile seç, ana butonla sil.
 */

(function () {
    'use strict';

    // ===== DOM =====
    const btnSelectFolder = document.getElementById('btn-select-folder');
    const btnNewScan = document.getElementById('btn-new-scan');
    const btnAddPhotos = document.getElementById('btn-add-photos');
    const landingSection = document.getElementById('landing-section');
    const progressSection = document.getElementById('progress-section');
    const resultsSection = document.getElementById('results-section');
    const headerStats = document.getElementById('header-stats');
    const progressPercent = document.getElementById('progress-percent');
    const progressTitle = document.getElementById('progress-title');
    const progressDetail = document.getElementById('progress-detail');
    const progressBar = document.getElementById('progress-bar');
    const resultsContainer = document.getElementById('results-container');
    const noResults = document.getElementById('no-results');
    const statTotal = document.getElementById('stat-total');
    const statGroups = document.getElementById('stat-groups');
    const statDuplicates = document.getElementById('stat-duplicates');
    const sensitivitySlider = document.getElementById('sensitivity-slider');
    const sensitivityValue = document.getElementById('sensitivity-value');
    const btnViewGrid = document.getElementById('btn-view-grid');
    const btnViewList = document.getElementById('btn-view-list');
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxInfo = document.getElementById('lightbox-info');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxOverlay = document.getElementById('lightbox-overlay');
    const deleteBar = document.getElementById('delete-bar');
    const deleteBarCount = document.getElementById('delete-bar-count');
    const btnDeselectAll = document.getElementById('btn-deselect-all');
    const btnDeleteSelected = document.getElementById('btn-delete-selected');
    const confirmModal = document.getElementById('confirm-modal');
    const confirmModalDesc = document.getElementById('confirm-modal-desc');
    const btnCancelDelete = document.getElementById('btn-cancel-delete');
    const btnConfirmDelete = document.getElementById('btn-confirm-delete');

    // Organize DOM
    const btnOrganize = document.getElementById('btn-organize');
    const organizeModal = document.getElementById('organize-modal');
    const organizeModalIcon = document.getElementById('organize-modal-icon');
    const organizeModalTitle = document.getElementById('organize-modal-title');
    const organizeModalDesc = document.getElementById('organize-modal-desc');
    const organizeLocationList = document.getElementById('organize-location-list');
    const btnOrganizeClose = document.getElementById('btn-organize-close');

    // Organize Options
    const organizeOptionsModal = document.getElementById('organize-options-modal');
    const btnCancelOrganize = document.getElementById('btn-cancel-organize');
    const btnStartOrganize = document.getElementById('btn-start-organize');

    // Batch Rename DOM
    const btnBatchRename = document.getElementById('btn-batch-rename');
    const btnRenameSelected = document.getElementById('btn-rename-selected');
    const renameModal = document.getElementById('rename-modal');
    const renameFormatInput = document.getElementById('rename-format-input');
    const renameStartInput = document.getElementById('rename-start-input');
    const renamePreview = document.getElementById('rename-preview');
    const btnCancelRename = document.getElementById('btn-cancel-rename');
    const btnConfirmRename = document.getElementById('btn-confirm-rename');

    // New Features DOM
    const btnQualityScan = document.getElementById('btn-quality-scan');
    const btnCompressSelected = document.getElementById('btn-compress-selected');
    const btnBatchCompressLanding = document.getElementById('btn-batch-compress-landing');
    const lightboxExif = document.getElementById('lightbox-exif');
    const exifDataContainer = document.getElementById('exif-data');

    // ===== State =====
    let currentAppMode = 'duplicate'; // 'duplicate' | 'gallery'
    let imageFiles = [];       // raw file entries
    let imageHashes = [];      // processed images with hashes
    let currentGroups = [];    // similarity groups
    let selectedSet = new Set(); // selected hash indices
    let currentView = 'grid';
    let isOrganizing = false;  // organize mode flag

    const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.avif', '.tiff', '.tif', '.dng'];
    const HASH_SIZE = 16;

    // ===== Thumbnail Generator =====
    async function getThumbnailUrl(file) {
        try {
            const bmp = await window.createImageBitmap(file, { resizeWidth: 300 });
            const canvas = document.createElement('canvas');
            canvas.width = bmp.width;
            canvas.height = bmp.height;
            canvas.getContext('2d').drawImage(bmp, 0, 0);
            return await new Promise(res => {
                canvas.toBlob(blob => {
                    res(URL.createObjectURL(blob));
                }, 'image/jpeg', 0.6);
            });
        } catch (e) {
            // Fallback to full file if bitmap generation fails
            return URL.createObjectURL(file);
        }
    }

    // ===== Lazy Image Observer =====
    const lazyImageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const imgEl = entry.target;
                const idx = imgEl.dataset.idx;
                const imgData = imageHashes[idx];
                if (imgData) {
                    if (!imgData.file) {
                        // Lazy load file metadata and thumbnail
                        imgData.fileHandle.getFile().then(async file => {
                            imgData.file = file;
                            imgData.size = file.size;
                            const sizeSpan = imgEl.parentElement.querySelector('.image-size');
                            if (sizeSpan) sizeSpan.textContent = fmtSize(file.size);
                            
                            imgData.url = await getThumbnailUrl(file);
                            imgEl.src = imgData.url;
                        }).catch(e => console.warn(e));
                    } else {
                        if (!imgData.url) {
                            getThumbnailUrl(imgData.file).then(url => {
                                imgData.url = url;
                                imgEl.src = imgData.url;
                            });
                        } else {
                            imgEl.src = imgData.url;
                        }
                    }
                }
                observer.unobserve(imgEl);
            }
        });
    }, { rootMargin: '200px 0px' });

    // ===== Events =====
    btnSelectFolder.addEventListener('click', selectFolder);
    btnNewScan.addEventListener('click', resetToLanding);
    sensitivitySlider.addEventListener('input', onSensitivityChange);
    btnViewGrid.addEventListener('click', () => setView('grid'));
    btnViewList.addEventListener('click', () => setView('list'));
    lightboxClose.addEventListener('click', closeLightbox);
    lightboxOverlay.addEventListener('click', closeLightbox);
    btnDeselectAll.addEventListener('click', () => { selectedSet.clear(); syncUI(); });
    btnDeleteSelected.addEventListener('click', showConfirm);
    btnCancelDelete.addEventListener('click', () => { confirmModal.style.display = 'none'; });
    btnConfirmDelete.addEventListener('click', doDelete);
    
    // Organize Actions
    btnOrganize.addEventListener('click', showOrganizeOptions);
    btnCancelOrganize.addEventListener('click', () => { organizeOptionsModal.style.display = 'none'; });
    btnStartOrganize.addEventListener('click', startOrganizeFlow);
    btnOrganizeClose.addEventListener('click', () => { organizeModal.style.display = 'none'; });

    // Batch Rename Actions
    btnBatchRename.addEventListener('click', startBatchRenameMode);
    btnAddPhotos.addEventListener('click', appendBatchRenameMode);
    btnRenameSelected.addEventListener('click', () => { renameModal.style.display = ''; updateRenamePreview(); });
    btnCancelRename.addEventListener('click', () => { renameModal.style.display = 'none'; });
    btnConfirmRename.addEventListener('click', executeBatchRename);
    renameFormatInput.addEventListener('input', updateRenamePreview);
    renameStartInput.addEventListener('input', updateRenamePreview);

    if (btnQualityScan) btnQualityScan.addEventListener('click', startQualityScanMode);
    if (btnCompressSelected) btnCompressSelected.addEventListener('click', compressSelected);
    if (btnBatchCompressLanding) btnBatchCompressLanding.addEventListener('click', startBatchRenameMode);

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (confirmModal.style.display !== 'none') confirmModal.style.display = 'none';
            else if (organizeOptionsModal.style.display !== 'none') organizeOptionsModal.style.display = 'none';
            else if (organizeModal.style.display !== 'none') organizeModal.style.display = 'none';
            else if (renameModal.style.display !== 'none') renameModal.style.display = 'none';
            else closeLightbox();
        }
    });

    // ===== Folder =====
    async function selectFolder() {
        currentAppMode = 'duplicate';
        try {
            const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
            await processFolder(handle);
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error(err);
                alert('Klasör seçilemedi. Lütfen tekrar deneyin.');
            }
        }
    }

    async function processFolder(handle) {
        showSection('progress');
        updateProgress(0, 'Klasör taranıyor...', 'Fotoğraflar aranıyor...');

        imageFiles = [];
        await collectImages(handle, '');

        if (imageFiles.length < 2) {
            alert(imageFiles.length === 0
                ? 'Seçilen klasörde fotoğraf bulunamadı.'
                : 'Karşılaştırma için en az 2 fotoğraf gereklidir.');
            resetToLanding();
            return;
        }

        updateProgress(5, 'Fotoğraflar analiz ediliyor...', `${imageFiles.length} fotoğraf bulundu`);

        imageHashes = [];
        for (let i = 0; i < imageFiles.length; i++) {
            const pct = 5 + Math.round((i / imageFiles.length) * 85);
            updateProgress(pct, 'Fotoğraflar analiz ediliyor...', `${i + 1} / ${imageFiles.length} işleniyor...`);
            try {
                const file = await imageFiles[i].handle.getFile();
                const hash = await computeHash(file);
                imageHashes.push({
                    id: i,
                    name: imageFiles[i].name,
                    path: imageFiles[i].path,
                    file,
                    fileHandle: imageFiles[i].handle,
                    parentHandle: imageFiles[i].parentHandle,
                    hash, size: file.size, type: file.type,
                    lastModified: file.lastModified,
                    url: null
                });
            } catch (err) {
                console.warn('Hash hatası:', imageFiles[i].name, err);
            }
        }

        updateProgress(95, 'Gruplar oluşturuluyor...', 'Benzerlikler hesaplanıyor...');
        currentGroups = findGroups(imageHashes, parseInt(sensitivitySlider.value));
        updateProgress(100, 'Tamamlandı!', `${currentGroups.length} benzer grup bulundu`);
        await delay(300);
        selectedSet.clear();
        showResults();
    }

    async function collectImages(dirHandle, path) {
        try {
            for await (const entry of dirHandle.values()) {
                if (entry.kind === 'file') {
                    const ext = entry.name.toLowerCase().substring(entry.name.lastIndexOf('.'));
                    if (IMAGE_EXTENSIONS.includes(ext)) {
                        imageFiles.push({
                            handle: entry,
                            parentHandle: dirHandle,
                            name: entry.name,
                            path: path ? `${path}/${entry.name}` : entry.name
                        });
                    }
                } else if (entry.kind === 'directory') {
                    await collectImages(entry, path ? `${path}/${entry.name}` : entry.name);
                }
            }
        } catch (err) {
            console.warn('Klasör okunamadı:', path, err);
        }
    }

    // ===== Hash =====
    function computeHash(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                try { resolve(getHash(img)); }
                catch (e) { reject(e); }
                finally { URL.revokeObjectURL(url); }
            };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Yüklenemedi')); };
            img.src = url;
        });
    }

    function getHash(img) {
        const c = document.createElement('canvas');
        const ctx = c.getContext('2d');
        c.width = c.height = HASH_SIZE;
        ctx.drawImage(img, 0, 0, HASH_SIZE, HASH_SIZE);
        const px = ctx.getImageData(0, 0, HASH_SIZE, HASH_SIZE).data;
        const gray = [];
        for (let i = 0; i < px.length; i += 4)
            gray.push(0.299 * px[i] + 0.587 * px[i+1] + 0.114 * px[i+2]);
        const avg = gray.reduce((a,b) => a+b, 0) / gray.length;
        return gray.map(g => g >= avg ? 1 : 0);
    }

    function hamming(a, b) {
        let d = 0;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
        return d;
    }

    // ===== Groups =====
    function findGroups(hashes, threshold) {
        const maxDist = Math.round(3 + (threshold - 1) * (77 / 19));
        const visited = new Set();
        const groups = [];
        for (let i = 0; i < hashes.length; i++) {
            if (visited.has(i)) continue;
            const group = [i];
            for (let j = i + 1; j < hashes.length; j++) {
                if (visited.has(j)) continue;
                if (hamming(hashes[i].hash, hashes[j].hash) <= maxDist) group.push(j);
            }
            if (group.length > 1) {
                group.forEach(x => visited.add(x));
                let td = 0, tc = 0;
                for (let a = 0; a < group.length; a++)
                    for (let b = a+1; b < group.length; b++) {
                        td += hamming(hashes[group[a]].hash, hashes[group[b]].hash);
                        tc++;
                    }
                groups.push({
                    indices: group,
                    similarity: Math.round((1 - (td/tc) / (HASH_SIZE*HASH_SIZE)) * 100)
                });
            }
        }
        return groups.sort((a,b) => b.similarity - a.similarity);
    }

    // ===== Sections =====
    function showSection(s) {
        landingSection.style.display = 'none';
        progressSection.style.display = 'none';
        resultsSection.style.display = 'none';
        headerStats.style.display = 'none';
        deleteBar.style.display = 'none';
        if (s === 'landing') landingSection.style.display = '';
        if (s === 'progress') progressSection.style.display = '';
        if (s === 'results') { resultsSection.style.display = ''; headerStats.style.display = ''; }
    }

    function updateProgress(pct, title, detail) {
        progressPercent.textContent = pct + '%';
        progressTitle.textContent = title;
        progressDetail.textContent = detail;
        progressBar.style.width = pct + '%';
        const circ = 2 * Math.PI * 42;
        const circle = document.querySelector('.spinner-fill');
        circle.style.strokeDasharray = circ;
        circle.style.strokeDashoffset = circ - (pct / 100) * circ;
    }

    // ===== Results =====
    function showResults() {
        showSection('results');
        const toolbar = document.querySelector('.results-toolbar');
        const newScanBtn = document.getElementById('btn-new-scan');

        if (currentAppMode === 'duplicate') {
            toolbar.style.display = '';
            newScanBtn.textContent = 'Yeni Tarama';
            btnAddPhotos.style.display = 'none';
            
            headerStats.style.display = '';
            statTotal.textContent = imageHashes.length;
            statGroups.textContent = currentGroups.length;
            let dups = 0;
            currentGroups.forEach(g => dups += g.indices.length - 1);
            statDuplicates.textContent = dups;
            
            renderGroups();
        } else if (currentAppMode === 'gallery') {
            toolbar.style.display = '';
            newScanBtn.textContent = 'Yeni Düzenleme';
            btnAddPhotos.style.display = '';
            
            headerStats.style.display = 'none';
            renderGallery();
        }
        
        syncDeleteBar();
    }

    function renderGroups() {
        resultsContainer.innerHTML = '';
        if (currentGroups.length === 0) { noResults.style.display = ''; return; }
        noResults.style.display = 'none';

        currentGroups.forEach((group, gi) => {
            // find best (largest)
            let bestIdx = group.indices[0], bestSize = imageHashes[group.indices[0]].size;
            group.indices.forEach(idx => {
                if (imageHashes[idx].size > bestSize) { bestSize = imageHashes[idx].size; bestIdx = idx; }
            });

            let simClass = 'similarity-low', simLabel = 'Düşük';
            if (group.similarity >= 95) { simClass = 'similarity-high'; simLabel = 'Çok Yüksek'; }
            else if (group.similarity >= 85) { simClass = 'similarity-high'; simLabel = 'Yüksek'; }
            else if (group.similarity >= 70) { simClass = 'similarity-medium'; simLabel = 'Orta'; }

            const card = document.createElement('div');
            card.className = 'group-card';

            card.innerHTML = `
                <div class="group-header">
                    <div class="group-title">
                        <div class="group-number">${gi + 1}</div>
                        <span class="group-label">Benzer Grup <span class="group-count">(${group.indices.length} fotoğraf)</span></span>
                    </div>
                    <div class="group-header-right">
                        <button class="btn-select-copies" data-gi="${gi}" data-best="${bestIdx}">Kopyaları Seç</button>
                        <span class="similarity-badge ${simClass}">%${group.similarity} · ${simLabel}</span>
                    </div>
                </div>
                <div class="group-images" id="gi-${gi}"></div>
            `;
            resultsContainer.appendChild(card);

            // bind "Kopyaları Seç"
            card.querySelector('.btn-select-copies').addEventListener('click', function() {
                const best = parseInt(this.dataset.best);
                group.indices.forEach(idx => { if (idx !== best) selectedSet.add(idx); });
                syncUI();
            });

            const container = card.querySelector(`#gi-${gi}`);
            group.indices.forEach(idx => {
                container.appendChild(buildCard(imageHashes[idx], idx, idx === bestIdx));
            });
        });
    }

    function renderGallery() {
        resultsContainer.innerHTML = '';
        if (imageHashes.length === 0) { noResults.style.display = ''; return; }
        noResults.style.display = 'none';

        const card = document.createElement('div');
        card.className = 'group-card';
        card.innerHTML = `
            <div class="group-header" style="display: flex; justify-content: space-between; align-items: center;">
                <div class="group-title">
                    <div class="group-number">🖼️</div>
                    <span class="group-label">Tüm Fotoğraflar <span class="group-count">(${imageHashes.length} adet)</span></span>
                </div>
                <button class="btn-ghost" id="btn-select-all-gallery" style="margin-left: auto;">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="margin-right: 6px; vertical-align: middle;">
                        <path d="M13.5 3.5L6.5 11.5L2.5 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    Tümünü Seç
                </button>
            </div>
            <div class="group-images" id="gallery-container"></div>
        `;
        resultsContainer.appendChild(card);

        // Select All Binding
        card.querySelector('#btn-select-all-gallery').addEventListener('click', () => {
            imageHashes.forEach((img, idx) => selectedSet.add(idx));
            syncUI(); // Update all cards visually
        });

        const container = card.querySelector('#gallery-container');
        imageHashes.forEach((img, idx) => {
            container.appendChild(buildCard(img, idx, false));
        });
    }

    function buildCard(img, idx, isBest) {
        const card = document.createElement('div');
        card.className = 'image-card' + (selectedSet.has(idx) ? ' selected' : '');
        card.dataset.idx = idx;

        // Checkbox
        const cb = document.createElement('div');
        cb.className = 'img-checkbox' + (selectedSet.has(idx) ? ' checked' : '');
        cb.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7L6 10L11 4" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        cb.addEventListener('click', e => {
            e.stopPropagation();
            if (selectedSet.has(idx)) {
                selectedSet.delete(idx);
                card.classList.remove('selected');
                cb.classList.remove('checked');
            } else {
                selectedSet.add(idx);
                card.classList.add('selected');
                cb.classList.add('checked');
            }
            syncDeleteBar();
        });

        const imgEl = document.createElement('img');
        imgEl.className = 'card-img';
        imgEl.dataset.idx = idx;
        if (img.url) {
            imgEl.src = img.url;
        } else {
            // Placeholder and lazy load
            lazyImageObserver.observe(imgEl);
        }
        imgEl.alt = img.name;

        const info = document.createElement('div');
        info.className = 'image-info';
        info.innerHTML = `<span class="image-name" title="${img.path}">${img.name}</span><span class="image-size">${fmtSize(img.size)}</span>`;

        card.appendChild(cb);
        if (isBest) {
            const badge = document.createElement('div');
            badge.className = 'image-badge badge-keep';
            badge.textContent = '✓ EN İYİ';
            card.appendChild(badge);
        }
        if (img.qualityIssue) {
            const issueBadge = document.createElement('div');
            issueBadge.className = 'quality-badge ' + (img.qualityIssue === 'Bulanık' ? 'quality-blur' : 'quality-dark');
            issueBadge.textContent = img.qualityIssue;
            issueBadge.style.position = 'absolute';
            issueBadge.style.top = '8px';
            issueBadge.style.right = '8px';
            card.appendChild(issueBadge);
        }
        
        card.appendChild(imgEl);
        card.appendChild(info);

        card.addEventListener('click', () => openLightbox(img));
        return card;
    }

    // ===== Sync UI after selection change =====
    function syncUI() {
        // Update all cards
        document.querySelectorAll('.image-card').forEach(card => {
            const idx = parseInt(card.dataset.idx);
            const isSelected = selectedSet.has(idx);
            card.classList.toggle('selected', isSelected);
            const cb = card.querySelector('.img-checkbox');
            if (cb) cb.classList.toggle('checked', isSelected);
        });
        syncDeleteBar();
    }

    function syncDeleteBar() {
        const count = selectedSet.size;
        if (count > 0) {
            deleteBar.style.display = '';
            deleteBarCount.textContent = `${count} fotoğraf seçildi`;
            
            if (currentAppMode === 'gallery') {
                btnRenameSelected.style.display = '';
            } else {
                btnRenameSelected.style.display = 'none';
            }
        } else {
            deleteBar.style.display = 'none';
        }
    }

    // ===== Delete =====
    function showConfirm() {
        const n = selectedSet.size;
        if (n === 0) return;
        confirmModalDesc.textContent = `${n} fotoğraf kalıcı olarak silinecek. Bu işlem geri alınamaz!`;
        confirmModal.style.display = '';
    }

    async function doDelete() {
        confirmModal.style.display = 'none';
        const toDelete = Array.from(selectedSet);
        let ok = 0, fail = 0;

        // Animate
        toDelete.forEach(idx => {
            document.querySelectorAll(`.image-card[data-idx="${idx}"]`).forEach(c => c.classList.add('removing'));
        });
        await delay(400);

        // Actually delete
        for (const idx of toDelete) {
            const img = imageHashes[idx];
            try {
                await img.parentHandle.removeEntry(img.name);
                if (img.url) { URL.revokeObjectURL(img.url); img.url = null; }
                img._deleted = true;
                ok++;
            } catch (err) {
                console.error('Silinemedi:', img.name, err);
                fail++;
            }
        }

        // Rebuild data without deleted
        imageHashes = imageHashes.filter(h => !h._deleted);
        
        // Rebuild indices
        imageHashes.forEach((h, i) => h.id = i);

        selectedSet.clear();
        
        if (currentAppMode === 'duplicate') {
            currentGroups = findGroups(imageHashes, parseInt(sensitivitySlider.value));
        }
        
        showResults();

        if (ok > 0) showToast(`✓ ${ok} fotoğraf silindi`);
        if (fail > 0) showToast(`⚠ ${fail} fotoğraf silinemedi`, true);
    }

    // ===== Lightbox & EXIF =====
    async function openLightbox(img) {
        if (!img.url) img.url = URL.createObjectURL(img.file);
        lightboxImg.src = img.url;
        lightboxInfo.innerHTML = `<strong>${img.name}</strong> · ${fmtSize(img.size)} · ${new Date(img.lastModified).toLocaleDateString('tr-TR')}`;
        
        // EXIF Oku
        lightboxExif.style.display = 'none';
        exifDataContainer.innerHTML = 'Okunuyor...';
        
        if (window.exifr && img.file) {
            try {
                const exif = await exifr.parse(img.file, {tiff: true, ifd0: true, exif: true});
                if (exif) {
                    let html = '';
                    const fields = [
                        { key: 'Make', label: 'Kamera Üreticisi' },
                        { key: 'Model', label: 'Kamera Modeli' },
                        { key: 'DateTimeOriginal', label: 'Çekim Tarihi' },
                        { key: 'ExposureTime', label: 'Enstantane' },
                        { key: 'FNumber', label: 'Diyafram' },
                        { key: 'ISO', label: 'ISO' },
                        { key: 'FocalLength', label: 'Odak Uzaklığı' }
                    ];
                    fields.forEach(f => {
                        if (exif[f.key]) {
                            let val = exif[f.key];
                            if (f.key === 'DateTimeOriginal' && val instanceof Date) val = val.toLocaleString('tr-TR');
                            if (f.key === 'ExposureTime') val = '1/' + Math.round(1/val) + ' s';
                            if (f.key === 'FNumber') val = 'f/' + val;
                            if (f.key === 'FocalLength') val = val + ' mm';
                            html += `<div class="exif-row"><span class="exif-label">${f.label}</span><span class="exif-value">${val}</span></div>`;
                        }
                    });
                    if (html) {
                        exifDataContainer.innerHTML = html;
                        lightboxExif.style.display = '';
                    } else {
                        exifDataContainer.innerHTML = 'EXIF verisi bulunamadı.';
                    }
                }
            } catch (e) {
                console.warn('EXIF okunamadı:', e);
            }
        }

        lightbox.style.display = '';
        document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
        lightbox.style.display = 'none';
        document.body.style.overflow = '';
        exifDataContainer.innerHTML = '';
        lightboxExif.style.display = 'none';
    }

    // ===== Sensitivity =====
    function onSensitivityChange() {
        sensitivityValue.textContent = sensitivitySlider.value;
        currentGroups = findGroups(imageHashes, parseInt(sensitivitySlider.value));
        statGroups.textContent = currentGroups.length;
        let d = 0; currentGroups.forEach(g => d += g.indices.length - 1);
        statDuplicates.textContent = d;
        selectedSet.clear();
        renderGroups();
        syncDeleteBar();
    }

    // ===== View =====
    function setView(v) {
        currentView = v;
        btnViewGrid.classList.toggle('active', v === 'grid');
        btnViewList.classList.toggle('active', v === 'list');
        resultsContainer.classList.toggle('list-view', v === 'list');
    }

    // ===== Reset =====
    function resetToLanding() {
        imageHashes.forEach(h => { if (h.url) URL.revokeObjectURL(h.url); });
        // Clean up observer
        document.querySelectorAll('.card-img').forEach(img => lazyImageObserver.unobserve(img));
        
        imageFiles = []; imageHashes = []; currentGroups = [];
        selectedSet.clear();
        resultsContainer.innerHTML = '';
        showSection('landing');
    }

    // ===== Toast =====
    function showToast(msg, isErr) {
        const t = document.createElement('div');
        t.className = 'toast' + (isErr ? ' error' : '');
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3000);
    }

    // ===== Utils =====
    function fmtSize(b) {
        if (b < 1024) return b + ' B';
        if (b < 1048576) return (b/1024).toFixed(1) + ' KB';
        return (b/1048576).toFixed(1) + ' MB';
    }
    function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

    // ================================================================
    // ===== BATCH RENAME FEATURE =====
    // ================================================================
    
    async function startBatchRenameMode() {
        currentAppMode = 'gallery';
        try {
            const fileHandles = await window.showOpenFilePicker({
                multiple: true,
                types: [{
                    description: 'Fotoğraf Dosyaları',
                    accept: {
                        'image/jpeg': ['.jpg', '.jpeg'],
                        'image/png': ['.png'],
                        'image/webp': ['.webp'],
                        'image/tiff': ['.tiff', '.tif'],
                        'image/x-adobe-dng': ['.dng']
                    }
                }]
            });
            
            showSection('progress');
            updateProgress(0, 'Fotoğraflar yükleniyor...', 'Seçilen fotoğraflar hazırlanıyor...');

            imageFiles = fileHandles.map(h => ({
                handle: h,
                name: h.name,
                path: h.name,
                parentHandle: null 
            }));

            if (imageFiles.length === 0) {
                alert('Seçim yapmadınız.');
                resetToLanding();
                return;
            }

            updateProgress(50, 'Fotoğraflar hazırlanıyor...', `${imageFiles.length} fotoğraf okundu`);

            // Ultra-fast mapping, no getFile() here!
            imageHashes = imageFiles.map((f, i) => ({
                id: i,
                name: f.name,
                path: f.path,
                file: null, // loaded lazily
                fileHandle: f.handle,
                parentHandle: f.parentHandle,
                size: 0, 
                type: '',
                lastModified: 0,
                url: null
            }));
            
            updateProgress(100, 'Tamamlandı!', `Galeri oluşturuluyor...`);
            await delay(300);
            selectedSet.clear();
            showResults();
            
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error(err);
                alert('Dosya seçimi başarısız oldu. Hata detayı: ' + err.message + ' (' + err.name + ')');
                resetToLanding();
            }
        }
    }

    async function appendBatchRenameMode() {
        try {
            const fileHandles = await window.showOpenFilePicker({
                multiple: true,
                types: [{
                    description: 'Fotoğraf Dosyaları',
                    accept: {
                        'image/jpeg': ['.jpg', '.jpeg'],
                        'image/png': ['.png'],
                        'image/webp': ['.webp'],
                        'image/tiff': ['.tiff', '.tif'],
                        'image/x-adobe-dng': ['.dng']
                    }
                }]
            });
            
            const startIndex = imageFiles.length;
            
            const newImageFiles = fileHandles.map(h => ({
                handle: h,
                name: h.name,
                path: h.name,
                parentHandle: null 
            }));
            
            imageFiles = imageFiles.concat(newImageFiles);

            const newHashes = newImageFiles.map((f, i) => ({
                id: startIndex + i,
                name: f.name,
                path: f.path,
                file: null, 
                fileHandle: f.handle,
                parentHandle: f.parentHandle,
                size: 0, 
                type: '',
                lastModified: 0,
                url: null
            }));
            
            imageHashes = imageHashes.concat(newHashes);
            showResults(); // Galeriye ekle ve UI güncelle
            
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error(err);
                alert('Dosya seçimi başarısız oldu. Hata detayı: ' + err.message + ' (' + err.name + ')');
            }
        }
    }

    function updateRenamePreview() {
        const val = renameFormatInput.value;
        const start = parseInt(renameStartInput.value) || 1;
        const name = val.replace('{n}', start);
        renamePreview.textContent = `Önizleme: ${name}.jpg`;
    }

    async function executeBatchRename() {
        const format = renameFormatInput.value;
        if (!format) {
            alert('Lütfen bir isim formatı girin.');
            return;
        }
        
        renameModal.style.display = 'none';

        let destDirHandle;
        try {
            alert('Lütfen isimlendirilmiş fotoğrafların KOPYALANACAĞI hedef klasörü seçin.');
            destDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (err) {
            if (err.name !== 'AbortError') {
                alert('Hedef klasör seçilemedi.');
            }
            return;
        }
        
        const toRename = Array.from(selectedSet).sort((a,b) => a - b);
        let ok = 0, fail = 0;
        let counter = parseInt(renameStartInput.value) || 1;

        showSection('progress');
        
        // TWO-PASS COPY & RENAME
        // Pass 1: Copy all to temp UUIDs in the destination directory to secure their contents safely
        const tempFiles = [];
        for (let i = 0; i < toRename.length; i++) {
            const idx = toRename[i];
            const img = imageHashes[idx];
            
            updateProgress(Math.round((i / toRename.length) * 50), 'İçerikler kopyalanıyor...', `${img.name}`);

            try {
                const extIdx = img.name.lastIndexOf('.');
                const ext = extIdx !== -1 ? img.name.substring(extIdx) : '.jpg';
                const tempName = `_temp_rename_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`;
                
                if (!img.file) img.file = await img.fileHandle.getFile();
                
                const tempFileHandle = await destDirHandle.getFileHandle(tempName, { create: true });
                const writable = await tempFileHandle.createWritable();
                await writable.write(img.file);
                await writable.close();
                
                tempFiles.push({
                    imgObj: img,
                    tempName: tempName,
                    tempHandle: tempFileHandle,
                    ext: ext
                });
            } catch (err) {
                console.error('Temp copy failed:', img.name, err);
                fail++;
            }
        }
        
        // Pass 2: Rename from temp to final format in the destination directory
        // We do NOT use getUniqueName here. We force overwrite so that "roma_1.jpg" exactly becomes "roma_1.jpg"
        // even if it replaces an old file in the destination.
        for (let i = 0; i < tempFiles.length; i++) {
            const item = tempFiles[i];
            const img = item.imgObj;
            
            updateProgress(50 + Math.round((i / tempFiles.length) * 50), 'İsimler ayarlanıyor...', `${item.tempName}`);

            try {
                let baseName = format.replace(/{n}/g, counter);
                let finalName = baseName + item.ext;
                
                const destFileHandle = await destDirHandle.getFileHandle(finalName, { create: true });
                const writable = await destFileHandle.createWritable();
                
                const tempFile = await item.tempHandle.getFile();
                await writable.write(tempFile);
                await writable.close();

                await destDirHandle.removeEntry(item.tempName);
                
                // Update internal reference
                if (img.url) URL.revokeObjectURL(img.url);
                img.name = finalName;
                img.path = finalName; // tam yol bilinmiyor, sadece ad
                img.parentHandle = destDirHandle;
                img.fileHandle = destFileHandle;
                img.file = await destFileHandle.getFile();
                img.url = URL.createObjectURL(img.file);
                
                ok++;
                counter++;
            } catch (err) {
                console.error('Final rename failed:', item.tempName, err);
                fail++;
            }
        }
        
        selectedSet.clear();
        showResults();
        
        if (ok > 0) showToast(`✓ ${ok} fotoğraf isimlendirildi ve hedefe kaydedildi.`);
        if (fail > 0) showToast(`⚠ ${fail} fotoğraf işlem göremedi.`, true);
    }

    // ================================================================
    // ===== GPS ORGANIZE FEATURE =====
    // ================================================================

    // ===== EXIF GPS Parser =====
    async function extractGPSFromFile(file) {
        try {
            // Only read first 64KB - EXIF is always at the start
            const slice = file.slice(0, 65536);
            const buffer = await slice.arrayBuffer();
            const view = new DataView(buffer);

            // Validate JPEG SOI marker
            if (view.getUint16(0, false) !== 0xFFD8) return null;

            // Find APP1 (EXIF) segment
            let offset = 2;
            while (offset < view.byteLength - 4) {
                const marker = view.getUint16(offset, false);
                if ((marker & 0xFF00) !== 0xFF00) break; // invalid marker

                if (marker === 0xFFE1) {
                    // Check for "Exif\0\0"
                    const exifCheck = view.getUint32(offset + 4, false);
                    if (exifCheck === 0x45786966) {
                        return parseEXIFGPS(view, offset + 10);
                    }
                }

                const segLen = view.getUint16(offset + 2, false);
                offset += 2 + segLen;
            }
            return null;
        } catch (e) {
            console.warn('EXIF parse error:', e);
            return null;
        }
    }

    function parseEXIFGPS(view, tiffOffset) {
        try {
            // Determine endianness
            const byteOrder = view.getUint16(tiffOffset, false);
            const le = (byteOrder === 0x4949); // 'II' = Little Endian

            // Get IFD0 offset
            const ifd0RelOffset = view.getUint32(tiffOffset + 4, le);
            const ifd0Offset = tiffOffset + ifd0RelOffset;

            // Find GPS IFD pointer in IFD0
            const entryCount = view.getUint16(ifd0Offset, le);
            for (let i = 0; i < entryCount; i++) {
                const entryOff = ifd0Offset + 2 + (i * 12);
                if (entryOff + 12 > view.byteLength) break;
                const tag = view.getUint16(entryOff, le);
                if (tag === 0x8825) { // GPSInfoIFDPointer
                    const gpsIFDRelOffset = view.getUint32(entryOff + 8, le);
                    return readGPSIFD(view, tiffOffset + gpsIFDRelOffset, tiffOffset, le);
                }
            }
            return null;
        } catch (e) {
            return null;
        }
    }

    function readGPSIFD(view, gpsOffset, tiffOffset, le) {
        const gps = {};
        const count = view.getUint16(gpsOffset, le);

        for (let i = 0; i < count; i++) {
            const entryOff = gpsOffset + 2 + (i * 12);
            if (entryOff + 12 > view.byteLength) break;

            const tag = view.getUint16(entryOff, le);
            const valueField = entryOff + 8;

            switch (tag) {
                case 0x0001: // GPSLatitudeRef (N/S)
                    gps.latRef = String.fromCharCode(view.getUint8(valueField));
                    break;
                case 0x0002: { // GPSLatitude (3 RATIONALs)
                    const dataOff = tiffOffset + view.getUint32(valueField, le);
                    if (dataOff + 24 <= view.byteLength) {
                        gps.lat = readGPSCoord(view, dataOff, le);
                    }
                    break;
                }
                case 0x0003: // GPSLongitudeRef (E/W)
                    gps.lonRef = String.fromCharCode(view.getUint8(valueField));
                    break;
                case 0x0004: { // GPSLongitude (3 RATIONALs)
                    const dataOff = tiffOffset + view.getUint32(valueField, le);
                    if (dataOff + 24 <= view.byteLength) {
                        gps.lon = readGPSCoord(view, dataOff, le);
                    }
                    break;
                }
            }
        }

        if (gps.lat && gps.lon && gps.latRef && gps.lonRef) {
            return {
                lat: dmsToDecimal(gps.lat, gps.latRef),
                lon: dmsToDecimal(gps.lon, gps.lonRef)
            };
        }
        return null;
    }

    function readGPSCoord(view, offset, le) {
        const deg = view.getUint32(offset, le) / view.getUint32(offset + 4, le);
        const min = view.getUint32(offset + 8, le) / view.getUint32(offset + 12, le);
        const sec = view.getUint32(offset + 16, le) / view.getUint32(offset + 20, le);
        return { deg, min, sec };
    }

    function dmsToDecimal(dms, ref) {
        let dec = dms.deg + (dms.min / 60) + (dms.sec / 3600);
        if (ref === 'S' || ref === 'W') dec = -dec;
        return dec;
    }

    // ===== Reverse Geocoding (Nominatim) =====
    const geocodeCache = new Map();
    let lastGeoReqTime = 0;

    function roundCoord(val) {
        // Round to ~1km precision for cache grouping
        return Math.round(val * 100) / 100;
    }

    function getCacheKey(lat, lon) {
        return `${roundCoord(lat)},${roundCoord(lon)}`;
    }

    async function reverseGeocode(lat, lon) {
        // Check cache first
        const key = getCacheKey(lat, lon);
        if (geocodeCache.has(key)) return geocodeCache.get(key);

        // Rate limit: 1 request per second
        const now = Date.now();
        const elapsed = now - lastGeoReqTime;
        if (elapsed < 1100) {
            await delay(1100 - elapsed);
        }
        lastGeoReqTime = Date.now();

        try {
            const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
            const resp = await fetch(url, {
                headers: { 'User-Agent': 'PhotoTwin/1.0 (photo-organizer-app)' }
            });

            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            const addr = data.address || {};
            // Ana şehir veya ile göre gruplamak için büyük bölgeleri (province/state/county) kasaba/köylere (town/village) tercih ediyoruz
            const city = addr.city || addr.province || addr.state || addr.county || addr.municipality || addr.town || addr.village || 'Bilinmeyen';
            const country = addr.country || 'Bilinmeyen';

            const result = { city, country };
            geocodeCache.set(key, result);
            return result;
        } catch (e) {
            console.error('Geocoding error:', e);
            const fallback = { city: 'Bilinmeyen', country: 'Bilinmeyen' };
            geocodeCache.set(key, fallback);
            return fallback;
        }
    }

    // ===== Organize Flow =====
    function showOrganizeOptions() {
        organizeOptionsModal.style.display = '';
    }

    async function startOrganizeFlow() {
        if (isOrganizing) return;
        
        organizeOptionsModal.style.display = 'none';
        const modeInput = document.querySelector('input[name="org-mode"]:checked');
        const mode = modeInput ? modeInput.value : 'folder';

        try {
            // 1. Select source folder
            const sourceHandle = await window.showDirectoryPicker({ mode: 'readwrite' });

            // 2. Select destination folder
            alert('Şimdi fotoğrafların taşınacağı HEDEF klasörü seçin.');
            const destHandle = await window.showDirectoryPicker({ mode: 'readwrite' });

            isOrganizing = true;
            showSection('progress');
            await organizePhotos(sourceHandle, destHandle, mode);
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error('Organize error:', err);
                alert('Bir hata oluştu: ' + err.message);
            }
            isOrganizing = false;
            showSection('landing');
        }
    }

    async function organizePhotos(sourceHandle, destHandle, mode) {
        updateProgress(0, 'Fotoğraflar taranıyor...', 'Kaynak klasör okunuyor...');

        // Collect all image files
        const files = [];
        await collectImageFiles(sourceHandle, '', files, sourceHandle);

        if (files.length === 0) {
            alert('Seçilen klasörde fotoğraf bulunamadı.');
            isOrganizing = false;
            showSection('landing');
            return;
        }

        updateProgress(5, 'GPS verileri okunuyor...', `${files.length} fotoğraf bulundu`);

        // Phase 1: Extract GPS from all files
        const gpsResults = []; // { file, gps, fileEntry }
        for (let i = 0; i < files.length; i++) {
            const pct = 5 + Math.round((i / files.length) * 35);
            updateProgress(pct, 'GPS verileri okunuyor...', `${i + 1} / ${files.length} - ${files[i].name}`);

            try {
                const file = await files[i].handle.getFile();
                const gps = await extractGPSFromFile(file);
                gpsResults.push({
                    name: files[i].name,
                    handle: files[i].handle,
                    parentHandle: files[i].parentHandle,
                    file,
                    gps
                });
            } catch (e) {
                console.warn('GPS read error:', files[i].name, e);
                gpsResults.push({
                    name: files[i].name,
                    handle: files[i].handle,
                    parentHandle: files[i].parentHandle,
                    file: null,
                    gps: null
                });
            }
        }

        // Separate files with and without GPS
        const withGPS = gpsResults.filter(r => r.gps !== null);
        const withoutGPS = gpsResults.filter(r => r.gps === null);

        if (withGPS.length === 0) {
            alert(`${files.length} fotoğrafın hiçbirinde GPS verisi bulunamadı.`);
            isOrganizing = false;
            showSection('landing');
            return;
        }

        updateProgress(40, 'Konumlar belirleniyor...', `${withGPS.length} fotoğrafta GPS bulundu`);

        // Phase 2: Reverse geocode unique locations
        const locationMap = new Map(); // cacheKey -> { city, country, files: [] }

        for (let i = 0; i < withGPS.length; i++) {
            const pct = 40 + Math.round((i / withGPS.length) * 40);
            const r = withGPS[i];
            const key = getCacheKey(r.gps.lat, r.gps.lon);

            if (!locationMap.has(key)) {
                updateProgress(pct, 'Konumlar belirleniyor...', `${i + 1} / ${withGPS.length} - Geocoding...`);
                const loc = await reverseGeocode(r.gps.lat, r.gps.lon);
                locationMap.set(key, { ...loc, files: [] });
            } else {
                updateProgress(pct, 'Konumlar belirleniyor...', `${i + 1} / ${withGPS.length} - ${r.name}`);
            }

            locationMap.get(key).files.push(r);
        }

        updateProgress(80, mode === 'folder' ? 'Dosyalar taşınıyor...' : 'İsimler değiştiriliyor...', 'Klasörler hazırlanıyor...');

        // Phase 3: Create folders/rename and move files
        let moved = 0, failed = 0;
        const locationSummary = [];
        const entries = Array.from(locationMap.values());
        
        // Track rename counters across all coordinate groups
        const globalRenameCounters = new Map();

        for (const loc of entries) {
            // Sanitize names
            const countrySafe = sanitizeFolderName(loc.country);
            const citySafe = sanitizeFolderName(loc.city);
            const locKey = `${countrySafe}_${citySafe}`;
            
            if (!globalRenameCounters.has(locKey)) {
                globalRenameCounters.set(locKey, 1);
            }

            try {
                // Her iki durumda da Ülke klasörünü oluşturuyoruz
                const countryDir = await destHandle.getDirectoryHandle(countrySafe, { create: true });
                let targetDir = countryDir;

                if (mode === 'folder') {
                    // Klasör modunda Şehir alt klasörü oluşturulur
                    targetDir = await countryDir.getDirectoryHandle(citySafe, { create: true });
                }

                let locMoved = 0;

                for (const fileEntry of loc.files) {
                    const pct = 80 + Math.round((moved / withGPS.length) * 18);
                    updateProgress(pct, mode === 'folder' ? 'Dosyalar taşınıyor...' : 'İsimler değiştiriliyor...', `${fileEntry.name}`);

                    try {
                        let finalName = fileEntry.name;

                        if (mode === 'rename') {
                            // Extract extension
                            const extIdx = fileEntry.name.lastIndexOf('.');
                            const ext = extIdx !== -1 ? fileEntry.name.substring(extIdx) : '.jpg';
                            
                            const currentCounter = globalRenameCounters.get(locKey);
                            // Ülke klasörüne attığımız için isme tekrar ülke yazmaya gerek yok, sadece Şehir_No yeterli
                            const baseName = `${citySafe}_${currentCounter}`;
                            finalName = baseName + ext;
                            
                            globalRenameCounters.set(locKey, currentCounter + 1);
                        }

                        // Ensure unique filename
                        const destName = await getUniqueName(targetDir, finalName);

                        // Copy file to destination
                        const destFileHandle = await targetDir.getFileHandle(destName, { create: true });
                        const writable = await destFileHandle.createWritable();
                        await writable.write(fileEntry.file);
                        await writable.close();

                        // Delete original (move semantics)
                        await fileEntry.parentHandle.removeEntry(fileEntry.name);

                        moved++;
                        locMoved++;
                    } catch (e) {
                        console.error('Move failed:', fileEntry.name, e);
                        failed++;
                    }
                }

                if (locMoved > 0) {
                    locationSummary.push({
                        country: loc.country,
                        city: loc.city,
                        count: locMoved
                    });
                }
            } catch (e) {
                console.error('Folder/Rename operation failed:', countrySafe, citySafe, e);
                failed += loc.files.length;
            }
        }

        updateProgress(100, 'Tamamlandı!', `${moved} fotoğraf organize edildi`);
        await delay(500);

        isOrganizing = false;
        showSection('landing');
        showOrganizeResult(moved, failed, withoutGPS.length, locationSummary);
    }

    async function collectImageFiles(dirHandle, path, results, rootHandle) {
        try {
            for await (const entry of dirHandle.values()) {
                if (entry.kind === 'file') {
                    const ext = entry.name.toLowerCase().substring(entry.name.lastIndexOf('.'));
                    if (IMAGE_EXTENSIONS.includes(ext)) {
                        results.push({
                            handle: entry,
                            parentHandle: dirHandle,
                            name: entry.name,
                            path: path ? `${path}/${entry.name}` : entry.name
                        });
                    }
                } else if (entry.kind === 'directory') {
                    await collectImageFiles(entry, path ? `${path}/${entry.name}` : entry.name, results, rootHandle);
                }
            }
        } catch (e) {
            console.warn('Dir read error:', path, e);
        }
    }

    function sanitizeFolderName(name) {
        // Remove or replace invalid folder name characters
        return name.replace(/[<>:"\/\\|?*]/g, '_').replace(/\s+/g, ' ').trim() || 'Bilinmeyen';
    }

    async function getUniqueName(dirHandle, name) {
        let finalName = name;
        let counter = 1;
        while (true) {
            try {
                await dirHandle.getFileHandle(finalName);
                // File exists, add counter
                const dot = name.lastIndexOf('.');
                if (dot !== -1) {
                    finalName = name.substring(0, dot) + ` (${counter})` + name.substring(dot);
                } else {
                    finalName = name + ` (${counter})`;
                }
                counter++;
            } catch (e) {
                // File doesn't exist, name is available
                return finalName;
            }
        }
    }

    function showOrganizeResult(moved, failed, skipped, locations) {
        organizeModalIcon.textContent = moved > 0 ? '✅' : '⚠️';
        organizeModalTitle.textContent = moved > 0 ? 'Organize Tamamlandı!' : 'İşlem Tamamlanamadı';

        organizeModalDesc.innerHTML = `
            <div class="organize-stats">
                <div class="organize-stat success">
                    <span>📁</span>
                    <span class="stat-num">${moved}</span> taşındı
                </div>
                ${failed > 0 ? `<div class="organize-stat">
                    <span>⚠️</span>
                    <span class="stat-num">${failed}</span> hata
                </div>` : ''}
                ${skipped > 0 ? `<div class="organize-stat skipped">
                    <span>📌</span>
                    <span class="stat-num">${skipped}</span> GPS yok (yerinde kaldı)
                </div>` : ''}
            </div>
        `;

        // Build location list
        organizeLocationList.innerHTML = '';
        if (locations.length > 0) {
            // Sort by count descending
            locations.sort((a, b) => b.count - a.count);

            locations.forEach(loc => {
                const item = document.createElement('div');
                item.className = 'organize-location-item';
                item.innerHTML = `
                    <div class="organize-location-name">
                        <span class="loc-flag">📍</span>
                        <span>${loc.country}</span>
                        <span class="loc-city">/ ${loc.city}</span>
                    </div>
                    <div class="organize-location-count">
                        ${loc.count} fotoğraf
                    </div>
                `;
                organizeLocationList.appendChild(item);
            });
        }

        organizeModal.style.display = '';
    }

    // ================================================================
    // ===== QUALITY SCAN FEATURE =====
    // ================================================================
    async function startQualityScanMode() {
        currentAppMode = 'gallery';
        try {
            const handle = await window.showDirectoryPicker({ mode: 'read' });
            showSection('progress');
            updateProgress(0, 'Klasör taranıyor...', 'Fotoğraflar aranıyor...');

            imageFiles = [];
            await collectImages(handle, '');

            if (imageFiles.length === 0) {
                alert('Seçilen klasörde fotoğraf bulunamadı.');
                resetToLanding();
                return;
            }

            updateProgress(10, 'Kalite analizi yapılıyor...', `${imageFiles.length} fotoğraf inceleniyor`);

            imageHashes = [];
            for (let i = 0; i < imageFiles.length; i++) {
                const pct = 10 + Math.round((i / imageFiles.length) * 80);
                updateProgress(pct, 'Kalite analizi yapılıyor...', `${i + 1} / ${imageFiles.length} işleniyor...`);
                try {
                    const file = await imageFiles[i].handle.getFile();
                    const quality = await analyzeImageQuality(file);
                    
                    if (quality.issue) {
                        imageHashes.push({
                            id: imageHashes.length,
                            name: imageFiles[i].name,
                            path: imageFiles[i].path,
                            file,
                            fileHandle: imageFiles[i].handle,
                            parentHandle: imageFiles[i].parentHandle,
                            size: file.size, 
                            type: file.type,
                            lastModified: file.lastModified,
                            url: null,
                            qualityIssue: quality.issue
                        });
                    }
                } catch (err) {
                    console.warn('Analiz hatası:', imageFiles[i].name, err);
                }
            }

            updateProgress(100, 'Tamamlandı!', `${imageHashes.length} problemli fotoğraf bulundu`);
            await delay(500);
            selectedSet.clear();
            showResults();

        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error(err);
                alert('Klasör seçilemedi.');
                resetToLanding();
            }
        }
    }

    function analyzeImageQuality(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const url = URL.createObjectURL(file);
            img.onload = () => {
                try {
                    const c = document.createElement('canvas');
                    const ctx = c.getContext('2d');
                    // Küçük bir boyuta küçült (hız için)
                    const w = 200, h = 200 * (img.height / img.width);
                    c.width = w; c.height = h;
                    ctx.drawImage(img, 0, 0, w, h);
                    
                    const imgData = ctx.getImageData(0, 0, w, h);
                    const px = imgData.data;
                    
                    // Ortalama Parlaklık
                    let sum = 0;
                    for (let i = 0; i < px.length; i += 4) {
                        sum += 0.299 * px[i] + 0.587 * px[i+1] + 0.114 * px[i+2];
                    }
                    const avgBrightness = sum / (px.length / 4);
                    
                    let issue = null;
                    if (avgBrightness < 30) issue = 'Karanlık';
                    if (avgBrightness > 225) issue = 'Çok Parlak';
                    
                    // Basit Bulanıklık Tespiti (Kenar algılama - Laplacian varyansı yaklaşımı)
                    // Hız için kaba bir contrast kontrolü yapıyoruz:
                    if (!issue) {
                        let diffSum = 0;
                        for (let i = 0; i < px.length - 4; i += 4) {
                            diffSum += Math.abs(px[i] - px[i+4]);
                        }
                        const avgDiff = diffSum / (px.length / 4);
                        if (avgDiff < 5) issue = 'Bulanık';
                    }

                    resolve({ issue });
                } catch (e) { 
                    resolve({ issue: null }); 
                } finally { 
                    URL.revokeObjectURL(url); 
                }
            };
            img.onerror = () => { URL.revokeObjectURL(url); resolve({ issue: null }); };
            img.src = url;
        });
    }

    // ================================================================
    // ===== COMPRESS FEATURE =====
    // ================================================================
    async function compressSelected() {
        const toCompress = Array.from(selectedSet);
        if (toCompress.length === 0) return;

        let destDirHandle;
        try {
            alert('Lütfen sıkıştırılmış fotoğrafların kaydedileceği hedef klasörü seçin.');
            destDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        } catch (err) {
            if (err.name !== 'AbortError') alert('Hedef klasör seçilemedi.');
            return;
        }

        showSection('progress');
        let ok = 0, fail = 0;
        let totalSavedBytes = 0;

        for (let i = 0; i < toCompress.length; i++) {
            const idx = toCompress[i];
            const img = imageHashes[idx];
            
            updateProgress(Math.round((i / toCompress.length) * 100), 'Sıkıştırılıyor...', `${img.name}`);

            try {
                if (!img.file) img.file = await img.fileHandle.getFile();
                
                const bmp = await window.createImageBitmap(img.file);
                const canvas = document.createElement('canvas');
                canvas.width = bmp.width;
                canvas.height = bmp.height;
                canvas.getContext('2d').drawImage(bmp, 0, 0);

                const blob = await new Promise(res => canvas.toBlob(res, 'image/webp', 0.6));
                
                const extIdx = img.name.lastIndexOf('.');
                const baseName = extIdx !== -1 ? img.name.substring(0, extIdx) : img.name;
                const finalName = baseName + '.webp';
                
                const destFileHandle = await destDirHandle.getFileHandle(finalName, { create: true });
                const writable = await destFileHandle.createWritable();
                await writable.write(blob);
                await writable.close();
                
                totalSavedBytes += (img.size - blob.size);
                ok++;
            } catch (err) {
                console.error('Sıkıştırma hatası:', img.name, err);
                fail++;
            }
        }
        
        selectedSet.clear();
        showResults();
        
        if (ok > 0) showToast(`✓ ${ok} fotoğraf sıkıştırıldı! Kazanılan alan: ${fmtSize(totalSavedBytes)}`);
        if (fail > 0) showToast(`⚠ ${fail} fotoğraf sıkıştırılamadı.`, true);
    }

})();
