import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { projects } from '../src/content/projects'

test('slash opens the terminal and runs help and projects', async ({
  page,
}) => {
  await page.goto('/about')
  const opener = page.getByRole('link', { name: 'Pit Wall' })
  await expect(
    page.getByRole('button', { name: 'Open terminal' }),
  ).toHaveAttribute('data-ready', 'true')
  await opener.focus()
  await page.keyboard.press('/')

  const terminal = page.getByRole('dialog', { name: 'Terminal' })
  const command = terminal.getByRole('textbox', { name: 'Terminal command' })
  const output = terminal.getByRole('log')
  await expect(terminal).toBeVisible()
  await expect(command).toBeFocused()
  await expect(output).toHaveAttribute('aria-live', 'polite')

  await command.fill('help')
  await command.press('Enter')
  await expect(output).toContainText('whoami')
  await expect(output).toContainText('sudo hire-v')

  await command.fill('projects')
  await command.press('Enter')
  for (const project of projects) {
    await expect(output).toContainText(project.title)
    await expect(output).toContainText(project.slug)
  }

  await command.fill('open does-not-exist')
  await command.press('Enter')
  await expect(output).toContainText(/unknown project.*does-not-exist/i)
  await expect(page).toHaveURL('/about')

  await page.keyboard.press('Escape')
  await expect(terminal).toBeHidden()
  await expect(opener).toBeFocused()
})

test('backtick opens the terminal and open navigates to a case study', async ({
  page,
}) => {
  const [project] = projects
  await page.goto('/about')
  await expect(
    page.getByRole('button', { name: 'Open terminal' }),
  ).toHaveAttribute('data-ready', 'true')
  await page.keyboard.press('`')

  const terminal = page.getByRole('dialog', { name: 'Terminal' })
  const command = terminal.getByRole('textbox', { name: 'Terminal command' })
  await expect(terminal).toBeVisible()
  await command.fill(`open ${project.slug}`)
  await command.press('Enter')

  await expect(page).toHaveURL(`/work/${project.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    project.title,
  )
  await expect(terminal).toBeHidden()
})

test('the terminal traps focus and Escape restores focus to its button', async ({
  page,
}) => {
  await page.goto('/about')
  const opener = page.getByRole('button', { name: 'Open terminal' })
  await opener.click()

  const terminal = page.getByRole('dialog', { name: 'Terminal' })
  const command = terminal.getByRole('textbox', { name: 'Terminal command' })
  await expect(command).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    terminal.getByRole('button', { name: 'Close terminal' }),
  ).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(command).toBeFocused()
  await page.keyboard.press('Escape')

  await expect(terminal).toBeHidden()
  await expect(opener).toBeFocused()
})

test('the page has no axe violations with the terminal open', async ({
  page,
}) => {
  await page.goto('/about')
  await page.getByRole('button', { name: 'Open terminal' }).click()
  const terminal = page.getByRole('dialog', { name: 'Terminal' })
  const command = terminal.getByRole('textbox', { name: 'Terminal command' })
  await command.fill('projects')
  await command.press('Enter')
  await expect(
    terminal.getByRole('log').getByRole('link').first(),
  ).toBeVisible()

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations, violations.map(({ id }) => id).join(', ')).toEqual([])
})
