// A hosted build uses normal URLs. The downloadable edition resolves the same
// paths to files packed into index.html, including the games and their artwork.
export function assetUrl(path) {
  return globalThis.__labAsset ? globalThis.__labAsset(path) : path;
}
