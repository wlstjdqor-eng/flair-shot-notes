// 앱의 글꼴(Pretendard)을 npm에서 한 번 받아 둔다. cdn.jsdelivr.net이 막힌 곳에서도 사진에 같은 글꼴이 나온다
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function font() {
  const dir = join(tmpdir(), 'pretendard-1.3.9'),
    at = join(dir, 'package');
  if (existsSync(at)) return at;
  try {
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', 'pretendard@1.3.9', '--silent'], { cwd: dir, stdio: 'pipe' });
    const tgz = readdirSync(dir).find(f => f.endsWith('.tgz'));
    execFileSync('tar', ['-xzf', tgz, 'package/dist/web/variable'], { cwd: dir });
    rmSync(join(dir, tgz));
    return at;
  } catch {
    console.log('글꼴을 받지 못해 기본 글꼴로 찍어요');
    return '';
  }
}
