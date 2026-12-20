import React from "react";

export class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Renderer error:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="app-error-fallback" role="alert">
        <div className="app-error-fallback__panel">
          <h1>Unable to display this page</h1>
          <p>The application encountered a renderer error. Reload the page to recover.</p>
          <button type="button" className="btn btn-primary" onClick={this.handleReload}>
            Reload application
          </button>
        </div>
      </div>
    );
  }
}

export function AppLoadingSplash({ text = "Loading..." }) {
  return <div className="app-root__splash">{text}</div>;
}
