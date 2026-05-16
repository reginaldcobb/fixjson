# JSON Fixer — Effortlessly Correct Malformed JSON

> A robust web application designed to validate, format, and repair malformed JSON data.

## Overview

JSON Fixer is a powerful and intuitive web-based tool crafted to address the common challenge of working with imperfect JSON data. In many development and data processing workflows, receiving malformed or syntactically incorrect JSON is a frequent occurrence, leading to parsing errors and workflow interruptions. This project provides a comprehensive solution by offering real-time validation, intelligent error highlighting, and automated correction capabilities, enabling developers and data professionals to quickly identify and rectify issues within their JSON structures.

The primary motivation behind JSON Fixer is to streamline the process of handling JSON data, reducing the time spent on debugging syntax errors and improving overall productivity. It aims to be an indispensable utility for anyone regularly interacting with JSON, from API developers to data analysts, by transforming complex, error-prone JSON into clean, valid, and easily parsable formats. The application is built with a focus on user experience, ensuring that even intricate JSON structures can be managed with ease and clarity.

## Features

| Feature | Description |
|---|---|
| **Real-time Validation** | Instantly checks JSON syntax as you type, providing immediate feedback on errors. |
| **Intelligent Error Highlighting** | Pinpoints the exact location of syntax errors, making debugging quick and efficient. |
| **Automated JSON Repair** | Attempts to automatically fix common JSON malformations, such as missing commas, quotes, or brackets. |
| **Pretty Printing & Formatting** | Organizes and indents JSON data into a human-readable format for better readability. |
| **Interactive Editor** | A user-friendly interface for inputting, editing, and viewing JSON content. |
| **Cross-platform Web Application** | Accessible directly in your browser, compatible with various operating systems and devices. |

## Tech Stack

| Category | Technologies |
|---|---|
| Language | TypeScript |
| Frontend | React, Vite |
| Backend | Node.js, Express (inferred) |
| UI Components | Shadcn UI (inferred from file structure) |
| Build Tools | Vite, esbuild |

## Setup & Installation

To get a local copy of JSON Fixer up and running, follow these steps:

1. Clone the repository:
   ```bash
   git clone https://github.com/reginaldcobb/fixjson.git
   cd fixjson
   ```
2. Install dependencies for both client and server:
   ```bash
   pnpm install
   cd client
   pnpm install
   cd ..
   ```
3. Build the project:
   ```bash
   pnpm run build
   ```
4. Run the project:
   ```bash
   pnpm start
   ```
   The application should now be accessible in your web browser, typically at `http://localhost:3000` or `http://localhost:5173`.

## Usage

Once the application is running, navigate to the provided local URL in your web browser. You will be presented with an interactive editor where you can paste or type your JSON data. The application will automatically validate and highlight any errors in real-time. Use the provided functionalities to format, clean, or repair your JSON as needed. The corrected or formatted JSON can then be copied for use in your applications or workflows.

---

*Built by [Reginald Cobb](https://github.com/reginaldcobb)*
