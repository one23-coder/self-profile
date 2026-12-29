/**
 * One probe shared by the three WebGL objects.
 *
 * It answers two questions: can this browser render at all, and is it doing so
 * on the CPU (SwiftShader, llvmpipe, WARP — common on locked-down office
 * machines and in remote desktops). A software rasteriser gets a 1x buffer and
 * no anisotropic shading, so the page stays responsive instead of stuttering
 * through a 2x physically based frame on every animation tick.
 */
export interface Gpu {
  ok: boolean
  software: boolean
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|warp/i

/** `?hq3d` forces the full-quality path on a software rasteriser (QA screenshots). */
function forced(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('hq3d')
  } catch {
    return false
  }
}

export function probeGpu(): Gpu {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) return { ok: false, software: false }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { ok: true, software: SOFTWARE.test(name) && !forced() }
  } catch {
    return { ok: false, software: false }
  }
}
