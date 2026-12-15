import {run} from 'madrun';

export default {
    'build': () => 'rspack build',
    'test': () => `tape '**/test/*.js' \
   '**/{menu,aleman,lunes,nemo}/**/*.spec.js' \
   'v2/**/*.spec.js' \
   'menos/**/*.spec.js'`,
    'watch:test': async () => `nodemon -w lib -w test -x "${await run('test')}"`,
    'lint': () => `putout .`,
    'fresh:lint': () => run('lint', '--fresh'),
    'lint:fresh': () => run('lint', '--fresh'),
    'fix:lint': () => run('lint', '--fix'),
    'coverage': async () => `c8 ${await run('test')}`,
    'coverage:lunes': () => `c8 --all --src=lunes --include='lunes/**/*.js' --exclude='**/*.spec.js' --exclude='**/fixture/**' --exclude='lunes/bundle.js' --check-coverage --lines=100 --branches=100 --functions=100 --statements=100 tape 'lunes/**/*.spec.js'`,
    'report': () => 'c8 report --reporter=lcov',
    'test:e2e': () => `playwright test --project=menu --project=nemo --project=menos --project=lunes`,
    'test:e2e:bundle': async () => `${await run('build')} && playwright test --project=bundle`,
    'test:e2e:menu': () => `playwright test --project=menu`,
    'test:e2e:nemo': () => `playwright test --project=nemo`,
    'test:e2e:lunes': () => `playwright test --project=lunes`,
};
