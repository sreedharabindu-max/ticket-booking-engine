import React from 'react';
import { X } from './Icons';

export default class ModalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error inside modal.',
    };
  }

  componentDidCatch(error) {
    console.error('ModalErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="modal-backdrop" onClick={this.props.onClose}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="badge-pill badge-danger">UI RECOVERY</span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  if (this.props.onClose) this.props.onClose();
                }}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <h3 className="display-font" style={{ margin: '0 0 8px' }}>
              Something went wrong displaying this modal
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: '0.86rem', color: '#fca5a5' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="btn btn-aurora"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (this.props.onClose) this.props.onClose();
              }}
            >
              Close
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
