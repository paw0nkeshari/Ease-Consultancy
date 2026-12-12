# Manual NVDA screen-reader verification

**Purpose:** Manual assistive-technology release check for Ease Consultancy.  
**Status:** Not yet performed. Automated axe-core and Playwright keyboard checks do not replace this test.

## Test setup
- Use a Windows PC with a current supported NVDA release and a current version of Microsoft Edge or Firefox.
- Test at 100% browser zoom. Repeat key checks at 200% zoom.
- Test the light, dark and midnight themes.
- Use the live site after the current accessibility fixes have deployed.

## Pages
- [ ] Homepage
- [ ] Services directory
- [ ] Contact form
- [ ] Career form
- [ ] Consultation booking form
- [ ] Finance calculator page
- [ ] 15CB / Form 146 service page
- [ ] Privacy Policy and Terms

## Navigation and landmarks
- [ ] Start at the top of the page. The first Tab stop announces “Skip to main content”.
- [ ] Activate the skip link and confirm focus/reading position moves to the main content.
- [ ] Use NVDA landmark navigation to find banner/header, navigation, main, and content-info/footer landmarks.
- [ ] Confirm the primary navigation has a meaningful accessible name and each link is announced with its destination.
- [ ] Open and close the mobile navigation using the keyboard. Confirm the expanded/collapsed state is announced and focus remains predictable.

## Headings and content
- [ ] Use NVDA heading navigation to move through the page. Heading levels should be logical with no unexplained jumps.
- [ ] Confirm each page has one meaningful main heading.
- [ ] Confirm decorative icons are not announced as meaningless characters.
- [ ] Read the About testimonials and service cards in browse mode; text and context should be understandable in reading order.

## Forms and interactive controls
- [ ] Every input has a clear label and its required/optional state is announced.
- [ ] Error/help text is associated with the relevant field and announced when appropriate.
- [ ] Required fields, select options, date controls and submit buttons are usable without a mouse.
- [ ] Submit forms only with safe test data; do not create duplicate real enquiries during this audit.
- [ ] The search field, results list and selected-result state are announced correctly.

## AI assistant, dialogs and theme controls
- [ ] The theme control announces its current action/state and is operable by keyboard.
- [ ] Open the AI assistant. Confirm its dialog name, input label, send button and close button are announced.
- [ ] Close the AI assistant with Escape and confirm focus returns to the launcher.
- [ ] Open the visitor-feedback dialog and check its accessible name, fields, close control and focus behaviour. Do not submit feedback during this test.
- [ ] Confirm focus indicators remain visible in all three themes.

## Result recording
Record browser, NVDA version, operating system, page, theme, issue, expected announcement, actual announcement and severity. Any issue that prevents navigation, form completion or understanding of content blocks release sign-off until fixed and retested.
