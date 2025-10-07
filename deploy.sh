#!/bin/bash

# MediCortex Deployment Script for Ubuntu VPS
# This script automates the deployment process

set -e  # Exit on any error

# Configuration
APP_NAME="medicortex"
DOMAIN="your-domain.com"  # Change this to your actual domain
EMAIL="your-email@domain.com"  # Change this for SSL certificate
DOCKER_COMPOSE_VERSION="2.21.0"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

error() {
    echo -e "${RED}[ERROR] $1${NC}"
    exit 1
}

warning() {
    echo -e "${YELLOW}[WARNING] $1${NC}"
}

info() {
    echo -e "${BLUE}[INFO] $1${NC}"
}

# Check if running as root
check_root() {
    if [[ $EUID -eq 0 ]]; then
        error "This script should not be run as root. Please run as a regular user with sudo privileges."
    fi
}

# Check Ubuntu version
check_ubuntu() {
    if ! grep -q "Ubuntu" /etc/os-release; then
        error "This script is designed for Ubuntu. Please check compatibility manually."
    fi
    
    UBUNTU_VERSION=$(lsb_release -rs)
    log "Detected Ubuntu $UBUNTU_VERSION"
    
    if ! dpkg --compare-versions "$UBUNTU_VERSION" "ge" "20.04"; then
        warning "Ubuntu version older than 20.04 detected. Some features may not work correctly."
    fi
}

# Update system packages
update_system() {
    log "Updating system packages..."
    sudo apt-get update -y
    sudo apt-get upgrade -y
    sudo apt-get install -y \
        curl \
        wget \
        git \
        unzip \
        software-properties-common \
        apt-transport-https \
        ca-certificates \
        gnupg \
        lsb-release \
        ufw \
        fail2ban \
        htop \
        nano \
        tree
}

# Install Docker
install_docker() {
    if command -v docker &> /dev/null; then
        log "Docker is already installed: $(docker --version)"
        return 0
    fi

    log "Installing Docker..."
    
    # Remove old versions
    sudo apt-get remove -y docker docker-engine docker.io containerd runc 2>/dev/null || true
    
    # Add Docker's official GPG key
    sudo mkdir -p /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    
    # Set up the repository
    echo \
        "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
        $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # Install Docker Engine
    sudo apt-get update -y
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    
    # Add user to docker group
    sudo usermod -aG docker $USER
    
    # Start and enable Docker
    sudo systemctl enable docker
    sudo systemctl start docker
    
    log "Docker installed successfully: $(docker --version)"
}

# Install Docker Compose
install_docker_compose() {
    if command -v docker-compose &> /dev/null; then
        log "Docker Compose is already installed: $(docker-compose --version)"
        return 0
    fi

    log "Installing Docker Compose..."
    
    # Download Docker Compose
    sudo curl -L "https://github.com/docker/compose/releases/download/v${DOCKER_COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    
    # Make it executable
    sudo chmod +x /usr/local/bin/docker-compose
    
    # Create symlink for easier access
    sudo ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose
    
    log "Docker Compose installed successfully: $(docker-compose --version)"
}

# Configure firewall
setup_firewall() {
    log "Configuring UFW firewall..."
    
    # Reset to defaults
    sudo ufw --force reset
    
    # Default policies
    sudo ufw default deny incoming
    sudo ufw default allow outgoing
    
    # Allow SSH
    sudo ufw allow ssh
    
    # Allow HTTP and HTTPS
    sudo ufw allow 80/tcp
    sudo ufw allow 443/tcp
    
    # Enable firewall
    sudo ufw --force enable
    
    log "Firewall configured successfully"
    sudo ufw status
}

# Setup Fail2Ban
setup_fail2ban() {
    log "Configuring Fail2Ban..."
    
    # Create custom jail configuration
    sudo tee /etc/fail2ban/jail.local > /dev/null <<EOF
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 3
backend = systemd

[sshd]
enabled = true
port = ssh
logpath = %(sshd_log)s
maxretry = 3

[nginx-http-auth]
enabled = true
filter = nginx-http-auth
port = http,https
logpath = /var/log/nginx/error.log
maxretry = 3

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
port = http,https
logpath = /var/log/nginx/error.log
maxretry = 3
EOF
    
    # Start and enable Fail2Ban
    sudo systemctl enable fail2ban
    sudo systemctl start fail2ban
    
    log "Fail2Ban configured successfully"
}

# Create application directories
create_directories() {
    log "Creating application directories..."
    
    APP_DIR="/home/$USER/$APP_NAME"
    
    # Create main application directory
    mkdir -p "$APP_DIR"
    mkdir -p "$APP_DIR/logs"
    mkdir -p "$APP_DIR/ssl"
    mkdir -p "$APP_DIR/backups"
    
    # Set permissions
    chmod 755 "$APP_DIR"
    chmod 755 "$APP_DIR/logs"
    chmod 700 "$APP_DIR/ssl"
    chmod 755 "$APP_DIR/backups"
    
    echo "$APP_DIR"
}

# Deploy application
deploy_application() {
    local app_dir=$1
    
    log "Deploying MediCortex application..."
    
    # Copy application files
    cp -r . "$app_dir/"
    
    cd "$app_dir"
    
    # Build and start the application
    log "Building Docker images..."
    docker-compose build --no-cache
    
    log "Starting application services..."
    docker-compose up -d
    
    # Wait for services to start
    sleep 10
    
    # Check if services are running
    if docker-compose ps | grep -q "Up"; then
        log "Application deployed successfully!"
    else
        error "Application failed to start. Check logs with: docker-compose logs"
    fi
}

# Setup SSL with Let's Encrypt
setup_ssl() {
    local domain=$1
    local email=$2
    
    if [[ "$domain" == "your-domain.com" ]] || [[ -z "$domain" ]]; then
        warning "Domain not configured. Skipping SSL setup."
        warning "To enable SSL later, update DOMAIN in this script and run: sudo certbot --nginx -d yourdomain.com"
        return 0
    fi
    
    log "Setting up SSL certificate for $domain..."
    
    # Install Certbot
    sudo snap install core; sudo snap refresh core
    sudo snap install --classic certbot
    sudo ln -sf /snap/bin/certbot /usr/bin/certbot
    
    # Get SSL certificate
    sudo certbot --nginx -d "$domain" --non-interactive --agree-tos --email "$email"
    
    # Setup auto-renewal
    sudo systemctl enable snap.certbot.renew.timer
    
    log "SSL certificate installed successfully"
}

# Create systemd service for auto-start
create_systemd_service() {
    local app_dir=$1
    
    log "Creating systemd service..."
    
    sudo tee /etc/systemd/system/medicortex.service > /dev/null <<EOF
[Unit]
Description=MediCortex Medical AI Assistant
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$app_dir
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
TimeoutStartSec=0
User=$USER
Group=docker

[Install]
WantedBy=multi-user.target
EOF

    sudo systemctl daemon-reload
    sudo systemctl enable medicortex
    
    log "Systemd service created and enabled"
}

# Setup monitoring and logging
setup_monitoring() {
    local app_dir=$1
    
    log "Setting up monitoring and logging..."
    
    # Create log rotation configuration
    sudo tee /etc/logrotate.d/medicortex > /dev/null <<EOF
$app_dir/logs/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 644 $USER $USER
    postrotate
        docker-compose -f $app_dir/docker-compose.yml restart medicortex-app
    endscript
}
EOF
    
    # Create backup script
    tee "$app_dir/backup.sh" > /dev/null <<EOF
#!/bin/bash
# MediCortex Backup Script

BACKUP_DIR="$app_dir/backups"
DATE=\$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="medicortex_backup_\$DATE.tar.gz"

# Create backup
cd "$app_dir"
tar -czf "\$BACKUP_DIR/\$BACKUP_FILE" \
    --exclude="backups" \
    --exclude="logs" \
    --exclude="node_modules" \
    --exclude=".git" \
    .

# Keep only last 7 backups
cd "\$BACKUP_DIR"
ls -t medicortex_backup_*.tar.gz | tail -n +8 | xargs -r rm

echo "Backup created: \$BACKUP_FILE"
EOF
    
    chmod +x "$app_dir/backup.sh"
    
    # Setup daily backup cron job
    (crontab -l 2>/dev/null; echo "0 2 * * * $app_dir/backup.sh") | crontab -
    
    log "Monitoring and backup configured"
}

# Health check function
health_check() {
    local app_dir=$1
    
    log "Performing health check..."
    
    cd "$app_dir"
    
    # Check if containers are running
    if ! docker-compose ps | grep -q "Up"; then
        error "Some containers are not running!"
    fi
    
    # Check if web service responds
    sleep 5
    if curl -f http://localhost/health > /dev/null 2>&1; then
        log "Health check passed! Application is running correctly."
    else
        warning "Health check failed. The application might not be fully ready yet."
        info "Try accessing http://your-server-ip in a few minutes."
    fi
}

# Print deployment summary
print_summary() {
    local app_dir=$1
    
    echo
    echo "======================================"
    echo "   MediCortex Deployment Complete!   "
    echo "======================================"
    echo
    echo "Application Directory: $app_dir"
    echo "Application URL: http://your-server-ip"
    echo
    echo "Admin Credentials:"
    echo "  Email: admin@medicortex.ru"
    echo "  Password: MediCortex2024!Admin"
    echo
    echo "Useful Commands:"
    echo "  View logs: cd $app_dir && docker-compose logs -f"
    echo "  Restart app: cd $app_dir && docker-compose restart"
    echo "  Stop app: cd $app_dir && docker-compose down"
    echo "  Start app: cd $app_dir && docker-compose up -d"
    echo "  Backup: $app_dir/backup.sh"
    echo
    echo "Security Features Enabled:"
    echo "  ✓ UFW Firewall (ports 22, 80, 443)"
    echo "  ✓ Fail2Ban intrusion prevention"
    echo "  ✓ Docker security best practices"
    echo "  ✓ Nginx security headers"
    echo "  ✓ Log rotation"
    echo "  ✓ Automatic backups"
    echo
    if [[ "$DOMAIN" != "your-domain.com" ]]; then
        echo "SSL Certificate: Configured for $DOMAIN"
    else
        echo "SSL Certificate: Not configured (update DOMAIN variable)"
    fi
    echo
}

# Main deployment function
main() {
    log "Starting MediCortex deployment on Ubuntu VPS..."
    
    check_root
    check_ubuntu
    update_system
    install_docker
    install_docker_compose
    setup_firewall
    setup_fail2ban
    
    APP_DIR=$(create_directories)
    deploy_application "$APP_DIR"
    
    if [[ "$DOMAIN" != "your-domain.com" ]] && [[ -n "$DOMAIN" ]]; then
        setup_ssl "$DOMAIN" "$EMAIL"
    fi
    
    create_systemd_service "$APP_DIR"
    setup_monitoring "$APP_DIR"
    health_check "$APP_DIR"
    print_summary "$APP_DIR"
    
    log "Deployment completed successfully!"
    warning "Please reboot the system to ensure all changes take effect:"
    warning "sudo reboot"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "MediCortex Deployment Script"
        echo "Usage: $0 [OPTIONS]"
        echo "Options:"
        echo "  --help, -h    Show this help message"
        echo "  --check       Run system checks only"
        echo ""
        echo "Before running, please edit the configuration variables:"
        echo "  DOMAIN: Your domain name (for SSL)"
        echo "  EMAIL: Your email address (for SSL certificate)"
        exit 0
        ;;
    --check)
        log "Running system checks..."
        check_ubuntu
        if command -v docker &> /dev/null; then
            log "✓ Docker is installed: $(docker --version)"
        else
            warning "✗ Docker is not installed"
        fi
        if command -v docker-compose &> /dev/null; then
            log "✓ Docker Compose is installed: $(docker-compose --version)"
        else
            warning "✗ Docker Compose is not installed"
        fi
        exit 0
        ;;
    *)
        main "$@"
        ;;
esac