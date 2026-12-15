import {test, expect} from '@playwright/test';
import {createMenuHelper} from '../helpers/menu.js';

test.describe('click area', () => {
    test('clicking the item row outside the label text runs the item', async ({page}) => {
        await page.goto('./');
        const menu = createMenuHelper(page);
        
        await menu.show();
        
        const item = menu
            .topMenu()
            .locator('.menu-item', {
                has: page.locator('label[data-menu-path="hello"]'),
            })
            .first();
        
        const box = await item.boundingBox();
        
        await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
        
        await expect
            .poll(menu.firedCallbacks)
            .toEqual(['hello']);
        
        await expect(menu.topMenu()).toBeHidden();
    });
});
