# Contributing to Claude Mobile Approver

First off, thank you for considering contributing to Claude Mobile Approver! It's people like you that make this tool better for everyone.

## Code of Conduct

By participating in this project, you are expected to uphold our Code of Conduct:

- Be respectful and inclusive
- Welcome newcomers and help them get started
- Focus on what is best for the community
- Show empathy towards other community members

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates. When you create a bug report, include as many details as possible:

- **Use a clear and descriptive title**
- **Describe the exact steps to reproduce the problem**
- **Provide specific examples**
- **Describe the behavior you observed and what you expected**
- **Include screenshots if relevant**
- **Include your environment details** (OS, Node version, etc.)

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion:

- **Use a clear and descriptive title**
- **Provide a detailed description of the proposed enhancement**
- **Explain why this enhancement would be useful**
- **List any alternatives you've considered**

### Pull Requests

1. Fork the repo and create your branch from `main`
2. If you've added code that should be tested, add tests
3. Ensure your code follows the existing style
4. Make sure your code lints
5. Write a clear commit message

## Development Setup

1. Fork and clone the repository
2. Install dependencies:
   ```bash
   cd backend && npm install
   cd ../mobile && npm install
   ```
3. Create a `.env` file from `.env.example`
4. Run the development server:
   ```bash
   cd backend && npm run dev
   ```

## Project Structure

```
claude-mobile-approver/
├── backend/          # Express.js backend server
├── web/             # Web interface (served by backend)
├── mobile/          # React Native mobile app
├── claude-hook*.py  # Claude Code hook scripts
└── docs/            # Additional documentation
```

## Coding Standards

### JavaScript/TypeScript
- Use ES6+ features
- Prefer async/await over callbacks
- Use meaningful variable names
- Add comments for complex logic

### Python
- Follow PEP 8
- Use type hints where appropriate
- Document functions with docstrings

### Commits
- Use clear, concise commit messages
- Reference issues and pull requests
- Follow conventional commits format:
  - `feat:` for new features
  - `fix:` for bug fixes
  - `docs:` for documentation
  - `style:` for formatting
  - `refactor:` for code restructuring
  - `test:` for tests
  - `chore:` for maintenance

## Testing

- Write tests for new features
- Ensure all tests pass before submitting PR
- Include both unit and integration tests where appropriate

## Documentation

- Update README.md if needed
- Document new features or changes
- Add inline comments for complex code
- Update API documentation

## Review Process

1. All submissions require review
2. Reviewers will provide feedback
3. Make requested changes
4. Once approved, your PR will be merged

## Community

- Join our [Discussions](https://github.com/yourusername/claude-mobile-approver/discussions)
- Ask questions in issues
- Help others with their questions
- Share your use cases and experiences

Thank you for contributing! 🎉