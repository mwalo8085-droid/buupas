// Downscale an image so it can be inspected inline.
import sharp from "sharp";

const [input, output, widthArg] = process.argv.slice(2);
const width = Number(widthArg || 900);

const img = sharp(input);
const meta = await img.metadata();
const height = Math.round((meta.height / meta.width) * width);

// Tall full-page shots are split into readable slices.
const sliceHeight = 1600;
const slices = Math.ceil(height / sliceHeight);

for (let i = 0; i < slices; i++) {
  const top = i * sliceHeight;
  const h = Math.min(sliceHeight, height - top);
  const out = slices === 1 ? output : output.replace(/\.png$/, `-${i + 1}.png`);
  await sharp(input)
    .resize({ width })
    .extract({ left: 0, top, width, height: h })
    .png({ quality: 90 })
    .toFile(out);
  console.log(out, `${width}x${h}`);
}
