FROM php:8.2-apache

# Install PDO MySQL extension
RUN docker-php-ext-install pdo pdo_mysql

# Enable Apache mod_rewrite (optional, but good practice)
RUN a2enmod rewrite

# Copy application source
COPY . /var/www/html/