# MediCortex VPS Deployment Guide

Complete step-by-step guide for deploying MediCortex medical AI assistant on Ubuntu VPS server.

## Prerequisites

### System Requirements
- **OS**: Ubuntu 20.04 LTS or newer
- **RAM**: Minimum 2GB, Recommended 4GB+
- **Storage**: Minimum 20GB free space
- **CPU**: Minimum 2 cores
- **Network**: Public IP address
- **Domain**: Optional but recommended for SSL

### Access Requirements
- SSH access to VPS with sudo privileges
- Non-root user account
- Internet connectivity on VPS

## Quick Start (Automated Deployment)

### 1. Connect to Your VPS
```bash
ssh your-username@your-vps-ip
```

### 2. Download and Run Deployment Script
```bash
# Upload all deployment files to your VPS
# You can use scp, rsync, or git clone

# Example with scp (run from your local machine):
# scp -r /path/to/medicortex/* your-username@your-vps-ip:~/medicortex/

# Or create directory and copy files manually
mkdir -p ~/medicortex
cd ~/medicortex

# Copy all deployment files here:
# - Dockerfile
# - docker-compose.yml
# - nginx.conf
# - nginx-site.conf
# - deploy.sh
# - All source code

# Make deployment script executable
chmod +x deploy.sh

# Edit configuration (IMPORTANT!)
nano deploy.sh
# Update these variables:
# DOMAIN="your-actual-domain.com"     # Your domain (or keep "your-domain.com" for IP-only access)
# EMAIL="your-email@domain.com"       # Your email for SSL certificate

# Run automated deployment
./deploy.sh
```

### 3. Access Your Application
After deployment completes:
- **URL**: `http://your-vps-ip` or `https://your-domain.com`
- **Admin Login**: 
  - Email: `admin@medicortex.ru`
  - Password: `MediCortex2024!Admin`

---

## Manual Step-by-Step Deployment

If you prefer manual installation or the automated script fails:

### Step 1: System Preparation

#### Update System
```bash
sudo apt update && sudo apt upgrade -y
```

#### Install Essential Packages
```bash
sudo apt install -y \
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
```

### Step 2: Install Docker

#### Remove Old Docker Versions
```bash
sudo apt remove -y docker docker-engine docker.io containerd runc 2>/dev/null || true
```

#### Install Docker Engine
```bash
# Add Docker's official GPG key
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# Set up repository
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# Install Docker
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Add user to docker group
sudo usermod -aG docker $USER

# Start Docker
sudo systemctl enable docker
sudo systemctl start docker

# Verify installation
docker --version
```

#### Install Docker Compose (Standalone)
```bash
sudo curl -L "https://github.com/docker/compose/releases/download/v2.21.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
sudo ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose

# Verify installation
docker-compose --version
```

**⚠️ IMPORTANT**: After Docker installation, log out and log back in for group changes to take effect:
```bash
exit
# Then reconnect via SSH
ssh your-username@your-vps-ip
```

### Step 3: Security Configuration

#### Configure Firewall (UFW)
```bash
# Reset firewall to defaults
sudo ufw --force reset

# Set default policies
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Allow essential services
sudo ufw allow ssh                    # SSH access
sudo ufw allow 80/tcp                # HTTP
sudo ufw allow 443/tcp               # HTTPS

# Enable firewall
sudo ufw --force enable

# Check status
sudo ufw status verbose
```

#### Setup Fail2Ban (Intrusion Prevention)
```bash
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
bantime = 7200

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
sudo systemctl status fail2ban
```

### Step 4: Application Deployment

#### Create Application Directory Structure
```bash
# Create main application directory
mkdir -p ~/medicortex
cd ~/medicortex

# Create subdirectories
mkdir -p logs ssl backups

# Set proper permissions
chmod 755 ~/medicortex
chmod 755 ~/medicortex/logs
chmod 700 ~/medicortex/ssl
chmod 755 ~/medicortex/backups
```

#### Upload Application Files
You need to copy all these files to `~/medicortex/`:

**Required Files:**
- `Dockerfile` - Docker build configuration
- `docker-compose.yml` - Service orchestration
- `nginx.conf` - Nginx main configuration  
- `nginx-site.conf` - Site-specific configuration
- `package.json` - Node.js dependencies
- `pnpm-lock.yaml` - Package lock file
- `src/` directory - Complete source code
- `public/` directory - Static assets
- `index.html` - Main HTML file
- All other project files

**Upload Methods:**

**Option A: Using SCP (from your local machine):**
```bash
# Run this from your local machine where you have the project
scp -r /path/to/medicortex/* your-username@your-vps-ip:~/medicortex/
```

**Option B: Using Git:**
```bash
# If your code is in a git repository
cd ~/medicortex
git clone https://github.com/your-username/medicortex.git .
```

**Option C: Manual upload:**
Use SFTP client like FileZilla, WinSCP, or similar to upload files.

#### Build and Start Application
```bash
cd ~/medicortex

# Verify all files are present
ls -la
# Should see: Dockerfile, docker-compose.yml, nginx.conf, nginx-site.conf, src/, package.json, etc.

# Build Docker images (this may take 5-10 minutes)
echo "Building Docker images..."
docker-compose build --no-cache

# Start all services
echo "Starting services..."
docker-compose up -d

# Wait for services to initialize
sleep 30

# Check service status
docker-compose ps

# View logs to ensure everything started correctly
docker-compose logs medicortex-app
```

#### Verify Deployment
```bash
# Check if containers are running
docker ps

# Test health endpoint
curl -f http://localhost/health

# Test main application
curl -I http://localhost

# If successful, you should see HTTP 200 response
```

### Step 5: SSL Certificate Setup (Recommended)

#### For Domain-Based Access Only
If you have a domain pointing to your VPS:

```bash
# Install Certbot
sudo snap install core
sudo snap refresh core
sudo snap install --classic certbot
sudo ln -sf /snap/bin/certbot /usr/bin/certbot

# Stop the application temporarily
cd ~/medicortex
docker-compose down

# Get SSL certificate (replace with your actual domain)
sudo certbot certonly --standalone -d your-domain.com --non-interactive --agree-tos --email your-email@domain.com

# Copy certificates to application directory
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem ~/medicortex/ssl/
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem ~/medicortex/ssl/
sudo chown $USER:$USER ~/medicortex/ssl/*

# Update nginx configuration for HTTPS
# Edit nginx-site.conf to add SSL configuration

# Restart application
docker-compose up -d

# Set up automatic renewal
sudo systemctl enable snap.certbot.renew.timer
```

#### SSL Configuration for Nginx
Add this to your `nginx-site.conf`:
```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /etc/nginx/ssl/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # ... rest of your configuration
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}
```

### Step 6: System Service Setup

#### Create Systemd Service for Auto-Start
```bash
sudo tee /etc/systemd/system/medicortex.service > /dev/null <<EOF
[Unit]
Description=MediCortex Medical AI Assistant
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/$USER/medicortex
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down
TimeoutStartSec=0
User=$USER
Group=docker

[Install]
WantedBy=multi-user.target
EOF

# Reload systemd and enable service
sudo systemctl daemon-reload
sudo systemctl enable medicortex

# Test service
sudo systemctl start medicortex
sudo systemctl status medicortex
```

### Step 7: Monitoring and Backup Setup

#### Configure Log Rotation
```bash
sudo tee /etc/logrotate.d/medicortex > /dev/null <<EOF
/home/$USER/medicortex/logs/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 644 $USER $USER
    postrotate
        docker-compose -f /home/$USER/medicortex/docker-compose.yml restart medicortex-app >/dev/null 2>&1 || true
    endscript
}
EOF
```

#### Create Backup Script
```bash
tee ~/medicortex/backup.sh > /dev/null <<'EOF'
#!/bin/bash
# MediCortex Backup Script

BACKUP_DIR="$HOME/medicortex/backups"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="medicortex_backup_$DATE.tar.gz"

echo "Starting backup process..."

# Create backup
cd "$HOME/medicortex"
tar -czf "$BACKUP_DIR/$BACKUP_FILE" \
    --exclude="backups" \
    --exclude="logs" \
    --exclude="node_modules" \
    --exclude=".git" \
    --exclude="dist" \
    .

# Keep only last 7 backups
cd "$BACKUP_DIR"
ls -t medicortex_backup_*.tar.gz 2>/dev/null | tail -n +8 | xargs -r rm

echo "Backup completed: $BACKUP_FILE"
echo "Backup size: $(du -h $BACKUP_DIR/$BACKUP_FILE | cut -f1)"
EOF

# Make backup script executable
chmod +x ~/medicortex/backup.sh

# Test backup script
~/medicortex/backup.sh

# Setup automatic daily backup (runs at 2 AM)
(crontab -l 2>/dev/null; echo "0 2 * * * $HOME/medicortex/backup.sh >> $HOME/medicortex/logs/backup.log 2>&1") | crontab -

# Verify cron job
crontab -l
```

#### Create Update Script
```bash
tee ~/medicortex/update.sh > /dev/null <<'EOF'
#!/bin/bash
# MediCortex Update Script

cd "$HOME/medicortex"

echo "Updating MediCortex..."

# Create backup before update
./backup.sh

# Pull latest changes (if using git)
# git pull origin main

# Rebuild and restart
docker-compose build --no-cache
docker-compose down
docker-compose up -d

echo "Update completed!"
EOF

chmod +x ~/medicortex/update.sh
```

---

## Post-Deployment Verification

### Comprehensive Health Check
```bash
cd ~/medicortex

echo "=== Container Status ==="
docker-compose ps

echo "=== Service Logs ==="
docker-compose logs --tail=50 medicortex-app

echo "=== Health Check ==="
curl -f http://localhost/health && echo "✓ Health check passed" || echo "✗ Health check failed"

echo "=== Web Response ==="
curl -I http://localhost 2>/dev/null | head -1

echo "=== Disk Usage ==="
df -h /home/$USER/medicortex

echo "=== Memory Usage ==="
free -m

echo "=== Docker Stats ==="
docker stats --no-stream
```

### Application Access
1. **Web Interface**: 
   - HTTP: `http://your-vps-ip`
   - HTTPS: `https://your-domain.com` (if SSL configured)

2. **Admin Login Credentials**:
   - **Email**: `admin@medicortex.ru`
   - **Password**: `MediCortex2024!Admin`

3. **Features to Test**:
   - User registration and login
   - Single model responses (Light, Medium, Heavy)
   - Consensus mode (Premium feature)
   - Message editing and regeneration
   - Chat history management

---

## Management and Maintenance

### Daily Operations
```bash
cd ~/medicortex

# View real-time logs
docker-compose logs -f medicortex-app

# Restart specific service
docker-compose restart medicortex-app

# Stop all services
docker-compose down

# Start all services
docker-compose up -d

# Check resource usage
docker stats

# View container details
docker inspect medicortex-web
```

### Maintenance Tasks

#### Weekly Maintenance
```bash
# Clean up Docker system
docker system prune -f

# Update system packages
sudo apt update && sudo apt upgrade -y

# Check service status
sudo systemctl status medicortex fail2ban ufw

# Review fail2ban status
sudo fail2ban-client status sshd
```

#### Monthly Maintenance
```bash
# Check disk usage
df -h
du -sh ~/medicortex/*

# Review and clean old logs
sudo logrotate -f /etc/logrotate.d/medicortex

# Check backup integrity
ls -la ~/medicortex/backups/
```

### Troubleshooting

#### Common Issues and Solutions

**1. Containers Won't Start**
```bash
# Check Docker daemon
sudo systemctl status docker

# Check compose file syntax
docker-compose config

# Rebuild without cache
docker-compose build --no-cache
docker-compose up -d
```

**2. Port Already in Use**
```bash
# Check what's using ports 80/443
sudo netstat -tulpn | grep :80
sudo netstat -tulpn | grep :443

# Kill conflicting processes if needed
sudo systemctl stop apache2 nginx  # If running
```

**3. Permission Issues**
```bash
# Fix Docker permissions
sudo usermod -aG docker $USER
# Log out and back in

# Fix application permissions
sudo chown -R $USER:$USER ~/medicortex
chmod -R 755 ~/medicortex
```

**4. SSL Certificate Issues**
```bash
# Check certificate status
sudo certbot certificates

# Renew certificates manually
sudo certbot renew --dry-run
sudo certbot renew
```

**5. Memory Issues**
```bash
# Check memory usage
free -m
htop

# Increase swap if needed
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### Log Locations
```bash
# Application logs
~/medicortex/logs/

# Docker compose logs
docker-compose logs medicortex-app

# Nginx logs (inside container)
docker-compose exec medicortex-app cat /var/log/nginx/access.log
docker-compose exec medicortex-app cat /var/log/nginx/error.log

# System logs
sudo journalctl -u medicortex
sudo journalctl -u docker
```

### Performance Optimization

#### For Production Use
```bash
# Optimize Docker settings
sudo tee /etc/docker/daemon.json > /dev/null <<EOF
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2"
}
EOF

sudo systemctl restart docker

# Set up monitoring (optional)
# Install and configure monitoring tools like Prometheus, Grafana
# This is beyond scope but recommended for production
```

### Security Best Practices

#### Additional Security Measures
```bash
# 1. Change default SSH port
sudo sed -i 's/#Port 22/Port 2222/' /etc/ssh/sshd_config
sudo systemctl restart sshd
sudo ufw allow 2222/tcp
sudo ufw delete allow ssh

# 2. Disable password authentication (use keys only)
sudo sed -i 's/#PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config
sudo systemctl restart sshd

# 3. Install and configure automatic security updates
sudo apt install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades

# 4. Set up intrusion detection
sudo apt install rkhunter chkrootkit
sudo rkhunter --update
```

---

## Update Procedures

### Application Updates
```bash
cd ~/medicortex

# Method 1: Using update script
./update.sh

# Method 2: Manual update
./backup.sh                          # Create backup first
# Upload new application files
docker-compose build --no-cache      # Rebuild images
docker-compose down                   # Stop services
docker-compose up -d                  # Start with new images
```

### System Updates
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Docker
sudo apt update && sudo apt install docker-ce docker-ce-cli containerd.io

# Update Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

---

## Backup and Restore

### Creating Backups
```bash
# Manual backup
cd ~/medicortex
./backup.sh

# Full system backup (optional)
sudo tar -czf ~/full-backup-$(date +%Y%m%d).tar.gz \
    ~/medicortex \
    /etc/nginx \
    /etc/fail2ban/jail.local \
    /etc/systemd/system/medicortex.service
```

### Restoring from Backup
```bash
# Stop application
cd ~/medicortex
docker-compose down

# Restore from backup
cd ~/medicortex/backups
tar -xzf medicortex_backup_YYYYMMDD_HHMMSS.tar.gz -C ~/medicortex-restore/

# Move restored files
mv ~/medicortex ~/medicortex-old
mv ~/medicortex-restore ~/medicortex

# Restart application
cd ~/medicortex
docker-compose up -d
```

---

## Support and Resources

### Getting Help
- **Application Logs**: Check `docker-compose logs -f medicortex-app`
- **System Logs**: Check `sudo journalctl -u medicortex`
- **Docker Issues**: Check `sudo systemctl status docker`

### Useful Commands Reference
```bash
# Application management
cd ~/medicortex
docker-compose ps                    # Check status
docker-compose logs -f              # View logs
docker-compose restart              # Restart services
docker-compose down && docker-compose up -d  # Full restart

# System monitoring
htop                                # System resources
df -h                              # Disk usage
free -m                            # Memory usage
sudo ufw status                    # Firewall status
sudo fail2ban-client status        # Intrusion prevention

# Maintenance
./backup.sh                        # Create backup
./update.sh                        # Update application
docker system prune -f             # Clean Docker resources
```

### Performance Tuning Tips
1. **Monitor Resource Usage**: Use `htop`, `docker stats`
2. **Optimize Images**: Regular `docker system prune`
3. **Log Management**: Ensure log rotation is working
4. **Security Updates**: Keep system packages updated
5. **Backup Strategy**: Test restore procedures regularly

---

## Conclusion

This guide provides comprehensive instructions for deploying MediCortex on Ubuntu VPS. The automated deployment script handles most tasks, but manual steps are provided for customization and troubleshooting.

**Key Points to Remember:**
- Always backup before making changes
- Monitor resource usage regularly
- Keep system and applications updated
- Test SSL renewal process
- Review security configurations periodically

For production use, consider additional monitoring, alerting, and backup strategies based on your specific requirements.