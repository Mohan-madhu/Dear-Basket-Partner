async function appendUploadFile(formData, file, platform, readFile = fetch) {
  if (!file?.uri) throw new Error('Select a file before uploading.');
  if (platform === 'web') {
    // Browser FormData requires binary data; a React Native URI descriptor
    // becomes the text "[object Object]" and multer receives no file.
    const response = await readFile(file.uri);
    if (!response.ok) throw new Error('The selected file could not be read.');
    formData.append('file', await response.blob(), file.name || 'upload');
  } else {
    formData.append('file', { uri: file.uri, name: file.name, type: file.type });
  }
}
module.exports = { appendUploadFile };
