# UI foundation — source and adaptation

## Source

The local `src/components/ui/button.tsx` is adapted from the official [shadcn/ui new-york-v4 Button source](https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/button.tsx), inspected on 2026-11-10. The retrieved source was upstream `main`; this note does not claim a pinned upstream commit. Local implementation is versioned with this repository.

Preserved architecture: component ownership in the repository, CVA variants, composable Radix Slot (`asChild`), `cn` utility, and `data-slot`/variant/size attributes. `cn` composes clsx and tailwind-merge. The scoped `@radix-ui/react-slot` package supplies the Slot primitive rather than the upstream aggregate `radix-ui` package.

Engineering Corporate adaptation: semantic navy, gold, outline and destructive variants use the project's reviewed CSS tokens and geometry. This intentionally avoids importing a generic visual theme or preflight that would overwrite the bespoke website. Tailwind integration is configured separately by the main agent.

Integrated controls: contact submission/revision review, administrator login and CMS save/publication. Other native controls remain native where they meet the interaction contract. This is a source-derived shadcn foundation, not a claim that every UI element has been converted or that accessibility is automatically guaranteed. Browser/keyboard/contrast testing remains required.

## License notice

Source: [shadcn/ui MIT License](https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md).

MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
