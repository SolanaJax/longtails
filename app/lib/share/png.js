import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

// A hosted server has no fonts of its own, and sharp then draws every letter of a share picture
// as an empty box. So the app ships a font (fonts/, with its licence) and points fontconfig at
// it, which is where sharp looks for fonts on Linux. fontconfig reads a config file that holds
// the folder's full path, so that file is written to the temp folder when this module loads,
// before sharp draws any text. On a Mac sharp reads the system's fonts and ignores all this.
const FONT_DIR = join(process.cwd(), 'app', 'lib', 'share', 'fonts')
const CONFIG_DIR = join(tmpdir(), 'longtails-fonts')
const CONFIG_FILE = join(CONFIG_DIR, 'fonts.conf')

const CONFIG = `<?xml version="1.0"?>
<fontconfig>
  <dir>${ FONT_DIR }</dir>
  <cachedir>${ join(CONFIG_DIR, 'cache') }</cachedir>
</fontconfig>
`

const pointAtFonts = () => {
  try {
    mkdirSync(CONFIG_DIR, { recursive: true })
    writeFileSync(CONFIG_FILE, CONFIG)
    process.env.FONTCONFIG_FILE = CONFIG_FILE
  } catch {
    // No temp folder to write to: the picture is drawn with whatever fonts the server has.
  }
}

pointAtFonts()

/**
 * A share picture's SVG markup as PNG bytes.
 * @param {string} svg
 */
export const pngOf = (svg) => sharp(Buffer.from(svg)).png().toBuffer()
