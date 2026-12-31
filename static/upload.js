const OWNER = 'steven-abrahams';
const REPO = 'professional-and-personal-web';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_JPEG_BYTES = 8 * 1024 * 1024;
const MAX_BATCH = 10;

const $ = (selector) => document.querySelector(selector);
const tokenField = $('#token');
const status = $('#status');
const workspace = $('#workspace');
const collectionSelect = $('#collection');
const removeCollectionSelect = $('#remove-collection');
const fileInput = $('#files');
const cameraInput = $('#camera-file');
const queueNode = $('#queue');
const galleryNode = $('#gallery');
const addButton = $('#add');
const clearButton = $('#clear-queue');
const dropZone = $('#drop-zone');
let token = '';
let manifest = [];
let queued = [];

function showStatus(message, kind = '') {
  status.textContent = message;
  status.dataset.kind = kind;
}

async function request(path, options = {}, credential = token) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${credential}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    cache: 'no-store',
  });
  const result = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.message || `GitHub returned HTTP ${response.status}.`;
    throw new Error(message);
  }
  return result;
}

function decodeContent(encoded) {
  const binary = atob(encoded.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function readManifest(credential = token) {
  const file = await request(`/contents/content/photos.json?ref=${BRANCH}`, {}, credential);
  const value = JSON.parse(decodeContent(file.content));
  if (!Array.isArray(value) || value.some((group) => !Array.isArray(group.photos))) {
    throw new Error('The gallery file has an unexpected format.');
  }
  return value;
}

function keyFor(group) {
  return group.id || group.title;
}

function populateCollections() {
  const previous = collectionSelect.value;
  const options = manifest.map((group, index) => {
    const key = String(keyFor(group));
    return { key, label: `${group.title} (${group.photos.length})`, index };
  });
  for (const select of [collectionSelect, removeCollectionSelect]) {
    select.replaceChildren(...options.map(({ key, label }) => {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = label;
      return option;
    }));
  }
  if (options.some((option) => option.key === previous)) collectionSelect.value = previous;
  renderGallery();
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
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(`Could not convert ${file.name} to JPEG.`)), 'image/jpeg', 0.9);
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
  if (accepted.length > available) showStatus(`You can add up to ${MAX_BATCH} photos in one commit.`, 'error');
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
  const ref = await request(`/git/ref/heads/${BRANCH}`);
  const parent = await request(`/git/commits/${ref.object.sha}`);
  const baseTree = await request(`/git/trees/${parent.tree.sha}?recursive=1`);
  if (baseTree.truncated) throw new Error('The repository tree is too large to safely inspect.');
  const existing = new Set(baseTree.tree.map((entry) => entry.path));
  for (const change of changes) {
    if (!change.delete && existing.has(change.path)) {
      throw new Error(`${change.path} already exists in the repository. Choose a different title.`);
    }
  }
  const tree = [];
  for (const change of changes) {
    if (change.delete) {
      tree.push({ path: change.path, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    const blob = await request('/git/blobs', {
      method: 'POST',
      body: JSON.stringify({ content: change.content, encoding: change.encoding }),
    });
    tree.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const nextTree = await request('/git/trees', {
    method: 'POST',
    body: JSON.stringify({ base_tree: parent.tree.sha, tree }),
  });
  const commit = await request('/git/commits', {
    method: 'POST',
    body: JSON.stringify({ message, tree: nextTree.sha, parents: [parent.sha] }),
  });
  await request(`/git/refs/heads/${BRANCH}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: false }),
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
  const key = collectionSelect.value;
  const previousTitle = selectedGroup(manifest, key)?.title;
  if (queued.some((item) => !item.title.trim() || !item.alt.trim())) {
    showStatus('Each photo needs a title and alt text.', 'error');
    return;
  }
  addButton.disabled = true;
  showStatus('Preparing JPEGs and checking the latest gallery…');
  try {
    const latestManifest = await readManifest();
    const group = collectionAt(latestManifest, key, previousTitle);
    const newPhotos = [];
    const changes = [];
    const used = new Set(latestManifest.flatMap((entry) => entry.photos.filter((photo) => photo.file).map((photo) => photo.file)));
    for (const item of queued) {
      const blob = await imageBlob(item.file);
      if (blob.size > MAX_JPEG_BYTES) throw new Error(`${item.file.name}: the resized JPEG is larger than 8 MB.`);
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
    showStatus('Committed to main. Run Actions → Publish site → Run workflow to make the photos public.', 'success');
  } catch (error) {
    showStatus(error.message, 'error');
    addButton.disabled = queued.length === 0;
  }
}

async function removePhoto(originalGroup, originalPhoto) {
  const groupKey = String(keyFor(originalGroup));
  const filename = originalPhoto.file;
  if (!safePhotoName(filename)) {
    showStatus('That photo has an invalid file name and cannot be removed here.', 'error');
    return;
  }
  if (!window.confirm(`Remove "${originalPhoto.title || filename}" from the gallery and delete its file from the repository?`)) return;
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
    showStatus('Removed from main. Run Actions → Publish site → Run workflow to update the public site.', 'success');
  } catch (error) {
    showStatus(error.message, 'error');
  }
}

async function connect() {
  const candidate = tokenField.value.trim();
  if (!candidate) {
    showStatus('Paste your fine-grained token first.', 'error');
    return;
  }
  $('#connect').disabled = true;
  showStatus('Checking repository access…');
  try {
    await request('', {}, candidate);
    manifest = await readManifest(candidate);
    token = candidate;
    tokenField.value = '';
    tokenField.disabled = true;
    $('#connect').hidden = true;
    $('#disconnect').hidden = false;
    workspace.hidden = false;
    populateCollections();
    showStatus('Connected. Your token is held only in this page’s memory.', 'success');
  } catch (error) {
    token = '';
    showStatus(`${error.message} Check that the token is limited to this repository and has Contents read and write.`, 'error');
  } finally {
    $('#connect').disabled = false;
  }
}

function disconnect() {
  token = '';
  manifest = [];
  workspace.hidden = true;
  tokenField.disabled = false;
  $('#connect').hidden = false;
  $('#disconnect').hidden = true;
  showStatus('Disconnected.');
}

$('#connect').addEventListener('click', connect);
$('#disconnect').addEventListener('click', disconnect);
$('#add').addEventListener('click', addPhotos);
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
  token = '';
  for (const item of queued) URL.revokeObjectURL(item.preview);
});
