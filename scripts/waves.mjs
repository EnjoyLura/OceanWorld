// Periodic slope field for normal detail, ray projection and atmospheric scattering.
import sharp from 'sharp'
import {wavePixels} from './wave-field.mjs'
await sharp(wavePixels(),{raw:{width:512,height:512,channels:4}}).removeAlpha().png().toFile('assets/waves.png')
