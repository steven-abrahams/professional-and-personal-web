const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_JPEG_BYTES = 3 * 1024 * 1024;
const MAX_BATCH = 1;
const $ = (selector) => document.querySelector(selector);
const status = $('#status');
const workspace = $('#workspace');
const collectionSelect = $('#collection');
const editCollectionSelect = $('#edit-collection');
const removeCollectionSelect = $('#remove-collection');
const fileInput = $('#files');
const cameraInput = $('#camera-file');
const queueNode = $('#queue');
const catalogEditorNode = $('#catalog-editor');
const galleryNode = $('#gallery');
const addButton = $('#add');
const clearButton = $('#clear-queue');
const saveCatalogButton = $('#save-catalog');
const discardCatalogButton = $('#discard-catalog');
const dropZone = $('#drop-zone');
const uploadView = $('#upload-view');
const catalogView = $('#catalog-view');
const uploadTab = $('#upload-tab');
const catalogTab = $('#catalog-tab');
let manifest = [];
let catalogBase = [];
let catalogDraft = [];
let queued = [];

function showStatus(message, kind = '') {
  status.textContent = message;
  status.dataset.kind = kind;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`/upload-api${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.error || `Uploader returned HTTP ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return result;
}

async function readManifest() {
  return apiRequest('/manifest');
}

function keyFor(group) {
  return group.id || group.title;
}

function copyManifest(groups) {
  return JSON.parse(JSON.stringify(groups));
}

function resetCatalogDraft(groups) {
  catalogBase = copyManifest(groups);
  catalogDraft = copyManifest(groups);
  updateCatalogActions();
}

function populateCollections() {
  const previous = collectionSelect.value;
  const previousEdit = editCollectionSelect.value;
  const previousRemove = removeCollectionSelect.value;
  const options = manifest.map((group, index) => {
    const key = String(keyFor(group));
    return { key, label: `${group.title} (${group.photos.length})`, index };
  });
  for (const select of [collectionSelect, editCollectionSelect, removeCollectionSelect]) {
    select.replaceChildren(...options.map(({ key, label }) => {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = label;
      return option;
    }));
  }
  if (options.some((option) => option.key === previous)) collectionSelect.value = previous;
  if (options.some((option) => option.key === previousEdit)) editCollectionSelect.value = previousEdit;
  if (options.some((option) => option.key === previousRemove)) removeCollectionSelect.value = previousRemove;
  resetCatalogDraft(manifest);
  renderGallery();
  renderCatalog();
}

function selectedGroup(groups, key) {
  return groups.find((group) => String(keyFor(group)) === key);
}

function safePhotoName(file) {
  return typeof file === 'string' && /^[a-zA-Z0-9._-]+$/.test(file) && file !== '.' && file !== '..';
}

function renderGallery() {
  const group = selectedGroup(manifest, removeCollectionSelect.value);
  galleryNode.replaceChildren();
  if (!group) return;
  const photos = group.photos.filter((photo) => photo.file && safePhotoName(photo.file));
  if (!photos.length) {
    const empty = document.createElement('p');
    empty.className = 'small';
    empty.textContent = 'No removable still photos in this collection.';
    galleryNode.append(empty);
    return;
  }
  for (const photo of photos) {
    const row = document.createElement('div');
    row.className = 'photo';
    const label = document.createElement('p');
    label.textContent = photo.title || photo.file;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'remove';
    button.textContent = 'Remove';
    button.addEventListener('click', () => removePhoto(group, photo));
    row.append(label, button);
    galleryNode.append(row);
  }
}

function stillPhotos(group) {
  return group?.photos.filter((photo) => photo.file && safePhotoName(photo.file) && /\.(jpe?g|png|tiff?|webp)$/i.test(photo.file)) || [];
}

function fieldValue(photo, field) {
  return typeof photo?.[field] === 'string' ? photo[field] : '';
}

function catalogHasChanges() {
  for (const baseGroup of catalogBase) {
    const draftGroup = selectedGroup(catalogDraft, String(keyFor(baseGroup)));
    if (!draftGroup) return true;
    for (const basePhoto of stillPhotos(baseGroup)) {
      const draftPhoto = draftGroup.photos.find((photo) => photo.file === basePhoto.file);
      if (!draftPhoto || !sameMetadata(basePhoto, draftPhoto)) return true;
    }
  }
  return false;
}

function updateCatalogActions() {
  const changed = catalogHasChanges();
  saveCatalogButton.disabled = !changed;
  discardCatalogButton.disabled = !changed;
}

function renderCatalog() {
  catalogEditorNode.replaceChildren();
  const group = selectedGroup(catalogDraft, editCollectionSelect.value);
  const photos = stillPhotos(group);
  if (!photos.length) {
    const empty = document.createElement('p');
    empty.className = 'catalog-empty';
    empty.textContent = 'No still photos in this collection.';
    catalogEditorNode.append(empty);
    updateCatalogActions();
    return;
  }
  for (const [index, photo] of photos.entries()) {
    const row = document.createElement('article');
    row.className = 'catalog-photo';
    const preview = document.createElement('img');
    const imageName = photo.file.replace(/\.[^.]+$/, '');
    preview.src = `/img/${encodeURIComponent(imageName)}-320.jpg`;
    preview.alt = '';
    preview.loading = 'lazy';
    const fields = document.createElement('div');
    const filename = document.createElement('p');
    filename.className = 'catalog-file';
    filename.textContent = `File: ${photo.file}`;
    const titleLabel = document.createElement('label');
    titleLabel.htmlFor = `catalog-title-${index}`;
    titleLabel.textContent = 'Display title / caption';
    const titleInput = document.createElement('input');
    titleInput.id = titleLabel.htmlFor;
    titleInput.type = 'text';
    titleInput.value = fieldValue(photo, 'title');
    titleInput.maxLength = 100;
    titleInput.placeholder = 'Optional display title';
    titleInput.addEventListener('input', () => {
      photo.title = titleInput.value;
      updateCatalogActions();
    });
    const altLabel = document.createElement('label');
    altLabel.htmlFor = `catalog-alt-${index}`;
    altLabel.textContent = 'Alt text';
    const altInput = document.createElement('input');
    altInput.id = altLabel.htmlFor;
    altInput.type = 'text';
    altInput.value = fieldValue(photo, 'alt');
    altInput.maxLength = 300;
    altInput.required = true;
    altInput.placeholder = 'Describe what is visible in the photo';
    altInput.addEventListener('input', () => {
      photo.alt = altInput.value;
      updateCatalogActions();
    });
    fields.append(filename, titleLabel, titleInput, altLabel, altInput);
    row.append(preview, fields);
    catalogEditorNode.append(row);
  }
  updateCatalogActions();
}

function sameMetadata(left, right) {
  return fieldValue(left, 'title') === fieldValue(right, 'title')
    && fieldValue(left, 'alt') === fieldValue(right, 'alt');
}

function setMetadata(photo, field, value) {
  const trimmed = value.trim();
  if (trimmed) photo[field] = trimmed;
  else delete photo[field];
}

async function saveCatalog() {
  if (!catalogHasChanges()) return;
  saveCatalogButton.disabled = true;
  discardCatalogButton.disabled = true;
  setViewTabsDisabled(true);
  catalogEditorNode.querySelectorAll('input').forEach((input) => { input.disabled = true; });
  showStatus('Checking the latest catalog…');
  try {
    const latestManifest = await readManifest();
    let updated = false;
    for (const baseGroup of catalogBase) {
      const baseGroupKey = String(keyFor(baseGroup));
      const draftGroup = selectedGroup(catalogDraft, baseGroupKey);
      const latestGroup = selectedGroup(latestManifest, baseGroupKey);
      if (!draftGroup || !latestGroup) throw new Error('A collection changed on GitHub. Refresh the page and try again.');
      for (const basePhoto of stillPhotos(baseGroup)) {
        const draftPhoto = draftGroup.photos.find((photo) => photo.file === basePhoto.file);
        if (!draftPhoto) throw new Error('A photo changed in the editor. Refresh the page and try again.');
        if (sameMetadata(basePhoto, draftPhoto)) continue;
        const latestPhoto = latestGroup.photos.find((photo) => photo.file === basePhoto.file);
        if (!latestPhoto) throw new Error(`"${basePhoto.file}" changed on GitHub. Refresh the page and try again.`);
        if (!sameMetadata(basePhoto, latestPhoto)) {
          throw new Error(`The catalog details for "${basePhoto.file}" changed on GitHub. Refresh the page before saving.`);
        }
        const title = fieldValue(draftPhoto, 'title');
        const alt = fieldValue(draftPhoto, 'alt');
        if (title.trim().length > 100 || !alt.trim() || alt.trim().length > 300) {
          throw new Error(`"${basePhoto.file}" needs a valid title (up to 100 characters) and alt text (1–300 characters).`);
        }
        setMetadata(latestPhoto, 'title', title);
        setMetadata(latestPhoto, 'alt', alt);
        updated = true;
      }
    }
    if (!updated) return;
    showStatus('Committing catalog changes…');
    await commitTree([
      { path: 'content/photos.json', content: `${JSON.stringify(latestManifest, null, 2)}\n`, encoding: 'utf-8' },
    ], 'Update portfolio photo details');
    manifest = latestManifest;
    populateCollections();
    showStatus('Catalog changes committed to main. The site will republish automatically; it may take a few minutes to update.', 'success');
  } catch (error) {
    showStatus(error.message, 'error');
    renderCatalog();
  } finally {
    setViewTabsDisabled(false);
  }
}

function discardCatalog() {
  catalogDraft = copyManifest(catalogBase);
  renderCatalog();
}

function showView(view) {
  const showCatalog = view === 'catalog';
  uploadView.hidden = showCatalog;
  catalogView.hidden = !showCatalog;
  uploadTab.setAttribute('aria-pressed', String(!showCatalog));
  catalogTab.setAttribute('aria-pressed', String(showCatalog));
  $('#page-title').textContent = showCatalog ? 'Edit Catalog' : 'Add a photo';
  $('#page-lede').textContent = showCatalog
    ? 'Update the display details for photos already in your portfolio.'
    : 'Drop one photo below, or choose it from your device. It will be committed to the gallery and published when the site is updated.';
}

function setViewTabsDisabled(disabled) {
  uploadTab.disabled = disabled;
  catalogTab.disabled = disabled;
}

function renderQueue() {
  queueNode.replaceChildren();
  for (const item of queued) {
    const row = document.createElement('div');
    row.className = 'photo';
    const preview = document.createElement('img');
    preview.src = item.preview;
    preview.alt = '';
    const fields = document.createElement('div');
    fields.className = 'photo-fields';
    const titleLabel = document.createElement('label');
    titleLabel.textContent = 'Title';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = item.title;
    titleInput.maxLength = 100;
    titleInput.addEventListener('input', () => { item.title = titleInput.value; });
    const altLabel = document.createElement('label');
    altLabel.textContent = 'Alt text';
    const altInput = document.createElement('input');
    altInput.type = 'text';
    altInput.value = item.alt;
    altInput.maxLength = 300;
    altInput.required = true;
    altInput.placeholder = 'Describe what is visible in the photo';
    altInput.addEventListener('input', () => { item.alt = altInput.value; });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'secondary';
    remove.textContent = 'Remove from selection';
    remove.addEventListener('click', () => {
      URL.revokeObjectURL(item.preview);
      queued = queued.filter((queuedItem) => queuedItem !== item);
      renderQueue();
    });
    fields.append(titleLabel, titleInput, altLabel, altInput, remove);
    row.append(preview, fields);
    queueNode.append(row);
  }
  addButton.disabled = queued.length === 0;
  clearButton.disabled = queued.length === 0;
}

function slug(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'photo';
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (context, width, height) => context.drawImage(bitmap, 0, 0, width, height),
        close: () => bitmap.close(),
      };
    } catch {
      // Some mobile browsers decode formats through Image but not createImageBitmap.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error(`${file.name}: this browser could not open the image. Try exporting it as JPEG.`));
      image.src = url;
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function imageBlob(file) {
  const image = await decodeImage(file);
  try {
    const scale = Math.min(1, 2500 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error(`Could not prepare ${file.name} for conversion.`);
    image.draw(context, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(`Could not convert ${file.name} to JPEG.`)), 'image/jpeg', 0.85);
    });
  } finally {
    image.close();
  }
}

function addFiles(files) {
  const accepted = [];
  for (const file of files) {
    const supportedType = /^image\/(avif|bmp|gif|heic|heif|jpe?g|png|tiff?|webp)$/i.test(file.type);
    const supportedName = /\.(avif|bmp|gif|heic|heif|jpe?g|png|tiff?|webp)$/i.test(file.name);
    if (!supportedType && !supportedName) {
      showStatus(`${file.name}: choose an image file your browser can open.`, 'error');
    } else if (file.size > MAX_FILE_BYTES) {
      showStatus(`${file.name}: the source image is larger than 25 MB.`, 'error');
    } else {
      accepted.push(file);
    }
  }
  const available = MAX_BATCH - queued.length;
  if (accepted.length > available) showStatus('This uploader adds one photo per commit.', 'error');
  for (const file of accepted.slice(0, available)) {
    queued.push({
      file,
      title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
      alt: '',
      preview: URL.createObjectURL(file),
    });
  }
  renderQueue();
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function commitTree(changes, message) {
  const prepared = changes.map((change) => change.delete
    ? { path: change.path, delete: true }
    : {
      path: change.path,
      content: change.encoding === 'base64'
        ? change.content
        : bytesToBase64(new TextEncoder().encode(change.content)),
    });
  await apiRequest('/commit', {
    method: 'POST',
    body: JSON.stringify({ message, changes: prepared }),
  });
}

function collectionAt(groups, key, previousTitle) {
  const group = selectedGroup(groups, key);
  if (!group || group.title !== previousTitle) {
    throw new Error('That collection changed on GitHub. Refresh the page and try again.');
  }
  return group;
}

async function addPhotos() {
  if (!queued.length) return;
  if (catalogHasChanges()) {
    showStatus('Save or discard catalog changes before uploading a photo.', 'error');
    return;
  }
  const key = collectionSelect.value;
  const previousTitle = selectedGroup(manifest, key)?.title;
  if (queued.some((item) => !item.title.trim() || !item.alt.trim())) {
    showStatus('Each photo needs a title and alt text.', 'error');
    return;
  }
  addButton.disabled = true;
  setViewTabsDisabled(true);
  showStatus('Preparing JPEGs and checking the latest gallery…');
  try {
    const latestManifest = await readManifest();
    const group = collectionAt(latestManifest, key, previousTitle);
    const newPhotos = [];
    const changes = [];
    const used = new Set(latestManifest.flatMap((entry) => entry.photos.filter((photo) => photo.file).map((photo) => photo.file)));
    for (const item of queued) {
      const blob = await imageBlob(item.file);
      if (blob.size > MAX_JPEG_BYTES) throw new Error(`${item.file.name}: the resized JPEG is larger than 3 MB. Try a smaller image.`);
      const base = slug(item.title);
      let filename = `${base}.jpg`;
      let suffix = 2;
      while (used.has(filename)) filename = `${base}-${suffix++}.jpg`;
      used.add(filename);
      changes.push({
        path: `photos/${filename}`,
        content: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
        encoding: 'base64',
      });
      newPhotos.push({ file: filename, title: item.title.trim(), alt: item.alt.trim() });
    }
    group.photos.push(...newPhotos);
    changes.push({
      path: 'content/photos.json',
      content: `${JSON.stringify(latestManifest, null, 2)}\n`,
      encoding: 'utf-8',
    });
    showStatus('Committing the photos and gallery update…');
    await commitTree(changes, `Add ${newPhotos.length} portfolio photo${newPhotos.length === 1 ? '' : 's'}`);
    for (const item of queued) URL.revokeObjectURL(item.preview);
    queued = [];
    manifest = latestManifest;
    populateCollections();
    renderQueue();
    showStatus('Committed to main. The site will republish automatically; it may take a few minutes to update.', 'success');
  } catch (error) {
    showStatus(error.message, 'error');
    addButton.disabled = queued.length === 0;
  } finally {
    setViewTabsDisabled(false);
  }
}

async function removePhoto(originalGroup, originalPhoto) {
  if (catalogHasChanges()) {
    showStatus('Save or discard catalog changes before removing a photo.', 'error');
    return;
  }
  const groupKey = String(keyFor(originalGroup));
  const filename = originalPhoto.file;
  if (!safePhotoName(filename)) {
    showStatus('That photo has an invalid file name and cannot be removed here.', 'error');
    return;
  }
  if (!window.confirm(`Remove "${originalPhoto.title || filename}" from the gallery and delete its file from the repository?`)) return;
  setViewTabsDisabled(true);
  showStatus('Checking the latest gallery…');
  try {
    const latestManifest = await readManifest();
    const group = collectionAt(latestManifest, groupKey, originalGroup.title);
    const index = group.photos.findIndex((photo) => photo.file === filename);
    if (index < 0) throw new Error('That photo was already removed. Refresh the page.');
    group.photos.splice(index, 1);
    await commitTree([
      { path: `photos/${filename}`, delete: true },
      { path: 'content/photos.json', content: `${JSON.stringify(latestManifest, null, 2)}\n`, encoding: 'utf-8' },
    ], 'Remove portfolio photo');
    manifest = latestManifest;
    populateCollections();
    removeCollectionSelect.value = groupKey;
    renderGallery();
    showStatus('Removed from main. The site will republish automatically; it may take a few minutes to update.', 'success');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    setViewTabsDisabled(false);
  }
}

async function disconnect() {
  if (catalogHasChanges()) {
    showStatus('Save or discard catalog changes before disconnecting.', 'error');
    return;
  }
  try {
    await apiRequest('/logout', { method: 'POST' });
  } catch (error) {
    showStatus(`Could not disconnect: ${error.message}`, 'error');
    return;
  }
  manifest = [];
  workspace.hidden = true;
  $('#connect').hidden = false;
  $('#disconnect').hidden = true;
  showStatus('Disconnected.');
}

async function loadSession() {
  try {
    const session = await apiRequest('/session');
    manifest = await readManifest();
    $('#connect').hidden = true;
    $('#disconnect').hidden = false;
    workspace.hidden = false;
    populateCollections();
    showStatus(`Connected as ${session.login}.`, 'success');
  } catch (error) {
    showStatus(error.status === 401
      ? 'Sign in with GitHub to add or remove photos.'
      : `Could not check the GitHub session: ${error.message}`, error.status === 401 ? '' : 'error');
  }
}

$('#disconnect').addEventListener('click', disconnect);
$('#add').addEventListener('click', addPhotos);
uploadTab.addEventListener('click', () => showView('upload'));
catalogTab.addEventListener('click', () => showView('catalog'));
editCollectionSelect.addEventListener('change', renderCatalog);
saveCatalogButton.addEventListener('click', saveCatalog);
discardCatalogButton.addEventListener('click', discardCatalog);
$('#clear-queue').addEventListener('click', () => {
  for (const item of queued) URL.revokeObjectURL(item.preview);
  queued = [];
  renderQueue();
});
fileInput.addEventListener('change', () => {
  addFiles(fileInput.files);
  fileInput.value = '';
});
cameraInput.addEventListener('change', () => {
  addFiles(cameraInput.files);
  cameraInput.value = '';
});
removeCollectionSelect.addEventListener('change', renderGallery);
dropZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropZone.classList.add('dragging');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('dragging');
  addFiles(event.dataTransfer.files);
});
window.addEventListener('pagehide', () => {
  for (const item of queued) URL.revokeObjectURL(item.preview);
});

loadSession();
