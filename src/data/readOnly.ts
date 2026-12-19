import type { Repo } from './repo'

const READS = new Set<keyof Repo>(['all', 'ensureSeed', 'purgeTrash'])

/** Con el plan vencido, ver sigue funcionando; cualquier cambio avisa y no se guarda. */
export function guardRepo(repo: Repo, blocked: () => boolean, onBlocked: () => void): Repo {
  return new Proxy(repo, {
    get(target, key) {
      const fn = target[key as keyof Repo] as (...a: unknown[]) => unknown
      if (typeof fn !== 'function' || READS.has(key as keyof Repo)) return fn
      return (...args: unknown[]) => {
        if (!blocked()) return fn(...args)
        onBlocked()
        // Queda pendiente a propósito: la pantalla no debe seguir como si se hubiera guardado.
        return new Promise(() => {})
      }
    },
  })
}
