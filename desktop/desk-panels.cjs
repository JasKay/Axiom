'use strict';
const assert = require('node:assert/strict');

module.exports = async function (app, page) {
  await page.waitForSelector('body.operator-desk.pro-next');
  // Validate measured pane geometry, independent of the runner's animation clock.
  await page.addStyleTag({ content: '.app-layout { transition: none !important; }' });
  const panes = () => page.evaluate(() => {
    const layout = document.querySelector('.app-layout');
    const rect = (selector) => document.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      layout: layout.getBoundingClientRect().toJSON(),
      left: rect('.app-layout > .sidebar'),
      center: rect('.app-layout > main'),
      right: rect('.app-layout > .inspector'),
      savedLeft: layout.style.getPropertyValue('--desk-left'),
    };
  });
  const monitors = () => page.evaluate(() => ['preview', 'live-preview'].map(id =>
    document.getElementById(id).getBoundingClientRect().toJSON()));
  function assertStableMonitors(actual, expected, message) {
    // Native macOS window scaling can shift an individual grid edge ~1 CSS px.
    // Keep the same small absolute limit for location and dimensions.
    assert.equal(actual.length, expected.length, message);
    for (let i = 0; i < expected.length; i++) {
      for (const edge of ['left', 'top', 'right', 'bottom', 'width', 'height']) {
        assert.ok(Math.abs(actual[i][edge] - expected[i][edge]) <= 2,
          `${message}: monitor ${i + 1} ${edge} was ${expected[i][edge]}, now ${actual[i][edge]}`);
      }
    }
  }
  const runningOrder = page.locator('#next-running-panel');
  async function showRunningOrder() {
    if (!await runningOrder.isVisible()) await page.locator('#next-running-order').click();
    await runningOrder.waitFor({ state: 'visible' });
  }
  await showRunningOrder();
  for (const size of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 900, height: 650 }]) {
    await app.evaluate(({ BrowserWindow }, value) =>
      BrowserWindow.getAllWindows()[0].setContentSize(value.width, value.height), size);
    await page.waitForTimeout(250);
    const { layout, left, center, right, savedLeft } = await panes();
    const message = 'Center-first pane widths at ' + size.width + ': ' +
      JSON.stringify({ width: layout.width, left: left.width, center: center.width, right: right.width });
    // The updated sidebars intentionally do not match the old fixed pixel defaults.
    // Check that the rails fit without clipping and leave the majority for slides.
    assert.ok(left.width >= 130 && right.width >= 170, message);
    assert.ok(center.width >= layout.width * 0.5, message);
    assert.ok(Math.abs(left.left - layout.left) <= 1 && left.right <= center.left + 1 &&
      center.right <= right.left + 1 && right.right <= layout.right + 1, message);
    assert.equal(await page.locator('.studio-rail,.sidebar-toggle-pro').count(), 0);
    assert.ok(await page.locator('#next-service-switch').isVisible());

    const before = await monitors();
    const onAir = await page.evaluate(() => JSON.stringify(live));
    await page.locator('#editor').evaluate(element => { element.open = true; });
    await page.locator('#desk-type-dialog[open]').waitFor({ state: 'visible' });
    assertStableMonitors((await monitors()).slice(0, 1), before.slice(0, 1), 'Editing moved the center preview');
    assert.equal(await page.locator('#next-live-panel').isVisible(), false, 'Only Slide tools should be shown');
    assert.equal(await page.locator('#go-live').isVisible(), true);
    assert.equal(await page.evaluate(() => JSON.stringify(live)), onAir, 'Opening Slide tools changed Program');
    await page.locator('#close-slide-editor').click();
    await page.locator('#desk-type-dialog').waitFor({ state: 'hidden' });
    await page.locator('#next-live-tab').click();
    await page.locator('#live-preview').waitFor({ state: 'visible' });
    assertStableMonitors(await monitors(), before, 'Returning to Live moved the monitors');

    await app.evaluate(({ BrowserWindow }) => {
      const editor = BrowserWindow.getAllWindows()[0];
      editor.focus();
      editor.webContents.focus();
    });
    const handle = page.getByRole('separator', { name: 'Resize left pane' });
    await handle.waitFor({ state: 'visible' });
    await handle.focus();
    const readKeyState = () => page.evaluate(() => ({
      focused: document.hasFocus(),
      active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.outerHTML?.slice(0, 180),
      openDialogs: [...document.querySelectorAll('dialog[open]')].map(el => el.id),
      classes: document.body.className,
    }));
    assert.equal((await readKeyState()).active, 'Resize left pane',
      'Native keyboard focus did not reach the resize handle: ' + JSON.stringify(await readKeyState()));
    const selection = () => page.evaluate(() => JSON.stringify({ selectedEntry, page, live }));
    const beforeKey = await selection();
    await handle.press('ArrowRight');
    await page.waitForTimeout(200);
    const resized = await panes();
    assert.ok(parseFloat(resized.savedLeft) > parseFloat(savedLeft),
      'Keyboard resizing did not update the saved width: ' + JSON.stringify({
        size, savedLeft, newLeft: resized.savedLeft, ...await readKeyState()
      }));
    assert.equal(await selection(), beforeKey, 'Keyboard pane resize also changed the selected or live slide');
    // CI window managers can constrain a 1440px request to a smaller desktop.
    // At narrow widths the CSS cap intentionally leaves the center in control.
    assert.ok(resized.left.width >= left.width - 0.5, 'Widening must not shrink the left pane');
    if (layout.width >= 1280) {
      assert.ok(resized.left.width > left.width, 'Keyboard resizing did not expand the left pane: ' +
        JSON.stringify({ requested: size.width, actual: layout.width, before: left.width, after: resized.left.width }));
    }
    await page.locator('.desk-gear').click();
    await page.locator('#desk-theme').selectOption('light');
    assert.equal(await page.locator('body').getAttribute('data-desk-theme'), 'light');
    await page.locator('#desk-theme').selectOption('dark');
    assert.equal(await page.locator('body').getAttribute('data-desk-theme'), 'dark');
    await page.locator('#desk-reset').click();
    await page.getByRole('button', { name: 'Close Settings', exact: true }).click();
    await page.locator('#next-settings-panel').waitFor({ state: 'hidden' });
    await showRunningOrder();
    await page.waitForTimeout(220);
    assertStableMonitors(await monitors(), before, 'Reset did not restore the monitor layout');
  }
  console.log('PASS center-first panes, stable edit monitors, resizing, themes and reset at three native sizes');
};
