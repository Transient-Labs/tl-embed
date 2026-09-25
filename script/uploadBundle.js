import uploadToBunny from 'upload-to-bunny';
import pkg from "../package.json" with { type: "json" };

const storageZoneName = process.env.BUNNY_STORAGE_ZONE;
const accessKey = process.env.BUNNY_ACCESS_KEY;
const region = process.env.BUNNY_REGION || "";

uploadToBunny(`./dist/v${pkg.version}`, `embeds/v${pkg.version}`, {
  storageZoneName,
  accessKey,
  region,
  cleanDestination: "simple",
  maxConcurrentUploads: 10,
}).then(() => {
  console.log('Upload complete.');
}).catch((err) => {
  console.error('Upload failed:', err);
  process.exit(1);
});
