# Update Termux
pkg update && pkg upgrade -y

# Install required packages
pkg install nodejs mysql git -y

# Start MySQL
mysqld_safe &

# Wait 5 seconds then setup MySQL
sleep 5
mysql -u root -e "ALTER USER 'root'@'localhost' IDENTIFIED BY 'password123';"
mysql -u root -p"password123" -e "CREATE DATABASE whatsapp_clone;"

# Create project folder
mkdir -p whatsapp-clone/backend whatsapp-clone/frontend
cd whatsapp-clone