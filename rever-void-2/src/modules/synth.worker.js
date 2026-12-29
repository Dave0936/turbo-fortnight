import { synth } from './synth.js'

onmessage = ({ data }) => { const r = synth(data); postMessage(r, [r.out.buffer, r.peaks.buffer]) }
