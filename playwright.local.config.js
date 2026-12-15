import base from './playwright.config.js';

const transformLaunchOptions = (project) => ({
    ...project,
    use: {
        ...project.use,
        launchOptions: {
            executablePath,
        },
    },
});

const executablePath = process.env.CHROME_PATH;

export default {
    ...base,
    projects: base.projects.map(transformLaunchOptions),
};
